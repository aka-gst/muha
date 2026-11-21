// Уворот по конкретному пути: зрительные проекционные клетки (LC4, LPLC2 — налёт) → ≤2 перехода → рулевые нисходящие
// (DNa01–04, DNa11). Подграф из MaleCNS (связи ≥5 синапсов), как fruitfly-lab (LC10a→AOTU→DNa02) на FlyWire.
// Динамика — LIF с параметрами Shiu et al. 2024 (Nature): v_rest −52, порог −45, сброс −52 мВ, τm 20 мс, рефрактер 2.2 мс,
// τsyn 5 мс, 0.275 мВ на синапс × знак, задержка 1.8 мс, шаг 0.1 мс. Вход — пуассоновские спайки LC-клеток глаза (≤150 Гц).
import {rng} from './core.mjs';
export const SRC=/^(LC4|LPLC2)$/,DN=/^(DNa0[1-4]|DNa11)$/;
export function extractPath(g,{src=SRC,dn=DN,hops=2}={}){
  const M=g.meta,T=i=>M.types[M.typeIdx[i]],S=i=>M.sides[M.sideIdx[i]],n=g.n;
  const srcs=[],dns=[];for(let i=0;i<n;i++){const t=T(i);if(src.test(t))srcs.push(i);if(dn.test(t))dns.push(i)}
  // вниз от источников
  const down=new Int8Array(n).fill(-1);let fr=srcs.slice();srcs.forEach(i=>down[i]=0);
  for(let h=1;h<=hops;h++){const nx=[];for(const i of fr)for(let e=g.off[i];e<g.off[i+1];e++){const t=g.tg[e];if(down[t]<0){down[t]=h;nx.push(t)}}fr=nx}
  // вверх от DN: обратный индекс
  const inc=Array.from({length:n},()=>null);const isDn=new Uint8Array(n);dns.forEach(i=>isDn[i]=1);
  const up=new Int8Array(n).fill(-1);dns.forEach(i=>up[i]=0);
  let level=new Set(dns);for(let h=1;h<=hops;h++){const nx=new Set();for(let i=0;i<n;i++){for(let e=g.off[i];e<g.off[i+1];e++)if(level.has(g.tg[e])&&up[i]<0){up[i]=h;nx.add(i)}}level=nx}
  const keep=[];for(let i=0;i<n;i++)if(down[i]===0||up[i]===0||(down[i]>=0&&up[i]>=0&&down[i]+up[i]<=hops+1))keep.push(i);
  const loc=new Int32Array(n).fill(-1);keep.forEach((i,k)=>loc[i]=k);
  const off=[0],tg=[],w=[];for(const i of keep){for(let e=g.off[i];e<g.off[i+1];e++){const t=loc[g.tg[e]];if(t>=0){tg.push(t);w.push(g.w[e]*g.sign[i])}}off.push(tg.length)}
  return {n:keep.length,ids:keep,off:Uint32Array.from(off),tg:Uint32Array.from(tg),w:Float32Array.from(w),
    src:srcs.map(i=>loc[i]),srcSide:srcs.map(S),srcType:srcs.map(T),dn:dns.map(i=>loc[i]),dnSide:dns.map(S),dnType:dns.map(T),
    types:keep.map(T),sides:keep.map(S)};
}
// перемешанный подграф: цели перемешаны (сохраняет вых./вх. степени и знак у источника), как в fruitfly-lab
export function scramblePath(p,seed){const R=rng(seed),tg=p.tg.slice();for(let i=tg.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[tg[i],tg[j]]=[tg[j],tg[i]]}return {...p,tg}}
export class LIF{
  constructor(p,{seed=1,dt=0.1}={}){this.p=p;this.dt=dt;this.R=rng(seed);const n=p.n;
    this.v=new Float32Array(n).fill(-52);this.gs=new Float32Array(n);this.ref=new Float32Array(n);
    this.D=Math.round(1.8/dt);this.ring=Array.from({length:this.D+1},()=>new Float32Array(n));this.t=0;
    this.rate=new Float32Array(n);this.count=new Uint32Array(n);this.silenced=new Uint8Array(n)}
  reset(){this.v.fill(-52);this.gs.fill(0);this.ref.fill(0);this.ring.forEach(r=>r.fill(0));this.count.fill(0);this.rate.fill(0)}
  // шаг ms миллисекунд; rate[i] — принудительная пуассоновская частота (Гц) для входных клеток
  run(ms){const {p,dt}=this,n=p.n,v=this.v,gs=this.gs,ref=this.ref,steps=Math.round(ms/dt),em=Math.exp(-dt/20),es=Math.exp(-dt/5);
    for(let s=0;s<steps;s++){const slot=this.t%(this.D+1),inbox=this.ring[slot];
      const spikes=[];
      for(let i=0;i<n;i++){gs[i]=gs[i]*es+inbox[i];inbox[i]=0;
        if(this.rate[i]>0){if(this.R()<this.rate[i]*dt/1000)spikes.push(i);continue}
        if(ref[i]>0){ref[i]-=dt;continue}
        v[i]=-52+(v[i]+52)*em+gs[i]*(1-em);
        if(v[i]>=-45&&!this.silenced[i]){spikes.push(i);v[i]=-52;ref[i]=2.2}}
      const out=this.ring[(this.t+this.D)%(this.D+1)];
      for(const i of spikes){this.count[i]++;for(let e=p.off[i];e<p.off[i+1];e++)out[p.tg[e]]+=0.275*p.w[e]}
      this.t++}}
}
