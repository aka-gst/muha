const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const avg=(a,f)=>a.length?a.reduce((s,x)=>s+f(x),0)/a.length:0;
function sampleValue(e={}){
  if(Number.isFinite(Number(e.performance)))return clamp(Number(e.performance));
  if(typeof e.ok==='boolean')return e.ok?1:0;
  return clamp(.5+Math.tanh((Number(e.reward)||0)*2)*.35);
}
export function learningTrend(history=[],minSamples=12){
  const rows=(Array.isArray(history)?history:[]).filter(x=>x&&Number.isFinite(Number(x.reward))).slice(-120);
  if(rows.length<minSamples)return {ready:false,samples:rows.length,required:minSamples,state:'insufficient',deltaPoints:null,rewardDelta:null,label:`LIVE TREND: ${rows.length}/${minSamples} исходов`,detail:'Нужно больше реальных переходов. Это индикатор TRAIN, не доказательство навыка.',windows:[]};
  const n=Math.min(24,Math.floor(rows.length/2)),prev=rows.slice(-2*n,-n),recent=rows.slice(-n);
  const before=avg(prev,sampleValue),after=avg(recent,sampleValue),rewardBefore=avg(prev,e=>Number(e.reward)||0),rewardAfter=avg(recent,e=>Number(e.reward)||0),delta=(after-before)*100,rd=rewardAfter-rewardBefore;
  let state='flat';if(delta>=5||rd>=.08)state='up';else if(delta<=-5||rd<=-.08)state='down';
  const bucketSize=Math.max(4,Math.floor(rows.length/8)),windows=[];
  for(let i=Math.max(0,rows.length-bucketSize*8);i<rows.length;i+=bucketSize){const part=rows.slice(i,Math.min(rows.length,i+bucketSize));if(!part.length)continue;windows.push({n:part.length,score:+(avg(part,sampleValue)*100).toFixed(1),reward:+avg(part,e=>Number(e.reward)||0).toFixed(4)});}
  return {ready:true,samples:rows.length,window:n,state,deltaPoints:+delta.toFixed(2),rewardDelta:+rd.toFixed(4),before:+(before*100).toFixed(1),after:+(after*100).toFixed(1),label:`LIVE TREND ${state==='up'?'↑':state==='down'?'↓':'→'} ${delta>=0?'+':''}${delta.toFixed(1)} п.п.`,detail:`окно ${n}+${n} реальных исходов · reward Δ ${rd>=0?'+':''}${rd.toFixed(3)} · не заменяет ZERO↔LEARNED frozen-проверку`,windows};
}
