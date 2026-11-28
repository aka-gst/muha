import {loadGraph} from '../node-load.mjs';import {extractPath,LIF} from '../path.mjs';
const g=loadGraph();const t0=Date.now();const p=extractPath(g);
const inh=[...p.w].filter(x=>x<0).length/p.w.length;console.log('подграф',p.n,'нейронов',p.tg.length,'связей',(inh*100).toFixed(0)+'% тормозящих',Date.now()-t0,'мс');
const cnt={};p.types.forEach(t=>cnt[t]=(cnt[t]||0)+1);console.log('крупные типы',Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,12).map(x=>x.join(':')).join(' '));
for(const eye of ['L','R']){for(const typ of ['LC4','LPLC2']){const L=new LIF(p,{seed:3});p.src.forEach((k,j)=>{if(p.srcSide[j]===eye&&p.srcType[j]===typ)L.rate[k]=100});const t1=Date.now();L.run(1000);
  const dn=p.dn.map((k,j)=>p.dnType[j]+p.dnSide[j]+':'+L.count[k]).join(' ');console.log(`${typ} глаз ${eye} 100 Гц 1 с → DN спайков: ${dn}  (${Date.now()-t1} мс расчёта)`)}}
