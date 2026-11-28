// Открытая проба (без обратной связи): муха неподвижна, один тёмный шар налетает под углом θ с расстояния 0.9 до 0.08 за 40 тиков.
// Ответ = средний руль (ΣDN_L − ΣDN_R) за налёт. Меры:
//   A (сторонность) = ср.руль(θ<0) − ср.руль(θ>0): >0 — поворот к шару (ипсилатерально), <0 — от шара;
//   B (крен) = ср.руль по всем θ; |ответ слева|, |ответ справа| — для К3.
import {FlyPlayer} from '../platform.mjs';
export const THETAS=[-60,-40,-25,-12,12,25,40,60];
export function loomProbe(g,opts={}){
  const p=new FlyPlayer(g,opts);const resp={};
  for(const th of THETAS){p.reset();let s=0;const R=0.06;
    for(let t=0;t<40;t++){const d=0.9-(0.82*t/39);p.see({disks:[{az:th,el:0,r:Math.atan(R/d)*180/Math.PI,dark:1}]});p.act();s+=p.lastSteer}
    resp[th]=s/40}
  const L=THETAS.filter(t=>t<0).map(t=>resp[t]),Rr=THETAS.filter(t=>t>0).map(t=>resp[t]),m=a=>a.reduce((x,y)=>x+y,0)/a.length;
  return {resp,A:m(L)-m(Rr),B:m([...L,...Rr]),absL:m(L.map(Math.abs)),absR:m(Rr.map(Math.abs))};
}
if(process.argv[1]&&process.argv[1].endsWith('probe-loom.mjs')){
  const {loadGraph}=await import('../node-load.mjs');const g=loadGraph();const t0=Date.now();
  console.log(JSON.stringify(loomProbe(g)),Date.now()-t0,'мс');
}
