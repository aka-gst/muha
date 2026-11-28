// Грибовидное тело мухи на MaleCNS v1.0 (CC-BY 4.0): нос → PN → KC → MBON, дофамин учит KC→MBON.
// Из коннектома без правок: кто с кем связан PN→KC, KC→MBON (≥5 синапсов), числа синапсов,
// какие MBON получают PAM (награда) или PPL1 (наказание) — по синапсам DAN→MBON.
// Ручное: «нос» (признак×уровень → PN), разреженность KC = верхние 10% на каждую сторону (замена APL),
// ошибка предсказания награды считается программой (петли MBON→DAN в коннектоме есть, но не моделируются).
// Валентность = Σ приближение (отсек PPL1) − Σ избегание (отсек PAM). Как в 20fly8 (dtecx, MIT) на FlyWire.
import {rng} from './core.mjs';
export {MBFly,playMB,fromData,toData} from '../../web/muha/mb-fly.mjs';
export function buildMB(g,{shufflePNKC=0}={}){
  const M=g.meta,T=i=>M.types[M.typeIdx[i]],S=i=>M.sides[M.sideIdx[i]],n=g.n;
  const kcL=new Int32Array(n).fill(-1);const kc=M.groups.kc;kc.forEach((i,k)=>kcL[i]=k);
  const mbL=new Int32Array(n).fill(-1);const mbon=M.groups.mbon;mbon.forEach((i,k)=>mbL[i]=k);
  const kcSide=Uint8Array.from(kc,i=>S(i)==='R'?1:0);
  // PN: нейроны типа *PN* с выходом на KC
  const pn={0:[],1:[]};const pnEdges=new Map();
  for(let i=0;i<n;i++){if(kcL[i]>=0||!/PN/.test(T(i)))continue;const ed=[];for(let e=g.off[i];e<g.off[i+1];e++){const k=kcL[g.tg[e]];if(k>=0)ed.push(k,g.w[e])}
    if(ed.length){pnEdges.set(i,Int32Array.from(ed));pn[S(i)==='R'?1:0].push(i)}}
  for(const s of [0,1])pn[s].sort((a,b)=>T(a)<T(b)?-1:T(a)>T(b)?1:a-b);
  // контроль ChessFly: перемешанный PN→KC (цели перемешаны среди KC той же стороны, веса и степени сохранены)
  if(shufflePNKC){const R=rng(shufflePNKC);for(const s of [0,1]){const all=[];for(const p of pn[s]){const ed=pnEdges.get(p);for(let q=0;q<ed.length;q+=2)all.push(ed[q])}
      for(let i=all.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[all[i],all[j]]=[all[j],all[i]]}let c=0;for(const p of pn[s]){const ed=pnEdges.get(p);for(let q=0;q<ed.length;q+=2)ed[q]=all[c++]}}}
  // KC→MBON — пластичные синапсы, старт = число синапсов
  const kOff=new Uint32Array(kc.length+1),tgt=[],w0=[];
  kc.forEach((i,k)=>{kOff[k]=tgt.length;for(let e=g.off[i];e<g.off[i+1];e++){const m=mbL[g.tg[e]];if(m>=0){tgt.push(m);w0.push(g.w[e])}}});kOff[kc.length]=tgt.length;
  // валентность MBON по дофамину
  const dan={pam:new Float32Array(mbon.length),ppl:new Float32Array(mbon.length)};
  for(const d of [...M.groups.pam,...M.groups.ppl1])for(let e=g.off[d];e<g.off[d+1];e++){const m=mbL[g.tg[e]];if(m>=0)dan[/^PAM/.test(T(d))?'pam':'ppl'][m]+=g.w[e]}
  const c=new Float32Array(mbon.length);for(let m=0;m<mbon.length;m++)c[m]=dan.ppl[m]>dan.pam[m]?1:dan.pam[m]>dan.ppl[m]?-1:0;
  return {pn,pnEdges,nKC:kc.length,kcSide,kOff,tgt:Uint16Array.from(tgt),w0:Float32Array.from(w0),c,nMBON:mbon.length,
    counts:{pn:pn[0].length+pn[1].length,pnL:pn[0].length,pnR:pn[1].length,kc:kc.length,kcmbon:tgt.length,approach:[...c].filter(x=>x>0).length,avoid:[...c].filter(x=>x<0).length}};
}
