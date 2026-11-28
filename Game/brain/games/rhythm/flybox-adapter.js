(function(){
'use strict';
const A=[0,1,2,3].map(i=>({id:'lane'+(i+1),label:'нажимает дорожку '+(i+1)})),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),tel=(e,d,l)=>window.FlyBoxTelemetry?.send?.(e,d,l);
async function api(){for(let i=0;i<200;i++){if(window.RhythmVsAPI)return window.RhythmVsAPI;await sleep(20)}throw new Error('RhythmVsAPI missing')}
window.FlyBoxGame={mode:'rhythm',version:24,actions:A,interval:10,settleMs:8,
 policy:{epsilonBase:.28,epsilonFloor:.01,epsilonDecayOutcomes:150,epsilonContextDecay:1.4,cnsWeightStart:.20,cnsWeightFloor:.01,qWeightBase:.72,qWeightGain:1.6,evidenceVisits:3,ucbScale:.028},
 async start(){const x=await api();await x.prepare();tel('rhythm-vs-ready',{lanes:4});return true},
 async unlockAudio(){const x=await api();return x.start()},
 async observe(){const x=await api(),s=x.snapshot();if(s.ended)return{ready:false,status:'песня закончилась',detail:`муха ${Math.round(s.fly.accuracy*100)}% · ты ${Math.round(s.player.accuracy*100)}%`,retryMs:500};if(!s.isPlaying)return{ready:false,status:'Rhythm VS готов — нажми «ЗАПУСТИТЬ / ЗВУК»',detail:'обе дорожки используют один chart',retryMs:100};const c=x.nearestFly();if(!c)return{ready:true,idle:true,status:'ждёт следующую ноту',detail:`навык мухи ${Math.round(s.fly.skill*100)}%`,retryMs:14};if(c.delta>34)return{ready:true,idle:true,status:'видит приближающуюся ноту',detail:`дорожка ${c.lane+1} · ${Math.round(c.delta)} мс`,retryMs:Math.max(8,Math.min(24,c.delta-22))};const one=[0,0,0,0];one[c.lane]=1;const phase=Math.min(4,Math.floor(s.fly.judged/28));return{ready:true,context:`vs-lane${c.lane}|phase${phase}`,features:[...one,clamp(c.delta/80,-1,1),s.fly.skill,s.fly.accuracy],cue:c,stats:s,summary:`та же нота · lane ${c.lane+1} · ${Math.round(c.delta)} мс`}},
 describeAction:i=>A[i]?.label||'нажимает',
 async act(i){const x=await api(),r=x.flyPress(i);return{applied:true,...r}},
 async evaluate(prev,i,next,act){const x=await api(),s=x.snapshot(),correct=i===prev?.cue?.lane;let reward=Number(act?.reward);if(!Number.isFinite(reward))reward=correct?-.25:-1;const perf=s.fly.skill;const summary=act?.judgment==='GHOST'?(correct?'верная дорожка, но плохой тайминг':'неверная дорожка'):`${act?.judgment||'MISS'} · навык ${Math.round(perf*100)}%`;tel('rhythm-vs-judgment',{target:prev?.cue?.lane,action:i,judgment:act?.judgment,reward,skill:perf,accuracy:s.fly.accuracy});return{reward:clamp(reward,-1.3,1),success:!!act?.success,performance:perf,summary,debug:{target:prev?.cue?.lane,action:i,delta:act?.delta,judgment:act?.judgment,accuracy:s.fly.accuracy,skill:perf}}},
 async reset(){const x=await api();x.reset();await x.start()}
};
})();
