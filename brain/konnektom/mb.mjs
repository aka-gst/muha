// Грибовидное тело мухи на MaleCNS v1.0 (CC-BY 4.0): нос → PN → KC → MBON, дофамин учит KC→MBON.
// Из коннектома без правок: кто с кем связан PN→KC, KC→MBON (≥5 синапсов), числа синапсов,
// какие MBON получают PAM (награда) или PPL1 (наказание) — по синапсам DAN→MBON.
// Ручное: «нос» (признак×уровень → PN), разреженность KC = верхние 10% на каждую сторону (замена APL),
// ошибка предсказания награды считается программой (петли MBON→DAN в коннектоме есть, но не моделируются).
// Валентность = Σ приближение (отсек PPL1) − Σ избегание (отсек PAM). Как в 20fly8 (dtecx, MIT) на FlyWire.
import {rng} from './core.mjs';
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
export class MBFly{
  // nose: число входных каналов (признак×уровень); каждому — один PN на каждой стороне
  constructor(mb,{channels,lr=0.05,gamma=0.95,sparsity=0.10,seed=1,noseSeed=0}={}){
    this.mb=mb;this.lr=lr;this.gamma=gamma;this.sp=sparsity;this.R=rng(seed);this.w=mb.w0.slice();this.block=false;
    this.drive=new Float32Array(mb.nKC);this.act=new Float32Array(mb.nKC);
    const need=channels;if(need>mb.pn[0].length||need>mb.pn[1].length)throw new Error('нос: каналов больше, чем PN');
    this.nose=[0,1].map(s=>{const ix=mb.pn[s].slice(0,need);if(noseSeed){const R=rng(noseSeed+s);const all=mb.pn[s].slice();for(let i=all.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[all[i],all[j]]=[all[j],all[i]]}return all.slice(0,need)}return ix});
    // масштаб: средний выход наивной мухи на один активный KC
    let tot=0;for(let k=0;k<mb.nKC;k++)for(let e=mb.kOff[k];e<mb.kOff[k+1];e++)tot+=mb.w0[e];this.Z=tot/mb.nKC*mb.nKC*sparsity;
  }
  rewireNose(seed){const R=rng(seed);this.nose=this.nose.map(arr=>{const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a})}
  shuffleLearned(seed){const R=rng(seed),w=this.w,mb=this.mb;  // перемешать выученные веса внутри каждого MBON
    const by=Array.from({length:mb.nMBON},()=>[]);for(let e=0;e<w.length;e++)by[mb.tgt[e]].push(e);
    for(const es of by){const vals=es.map(e=>w[e]);for(let i=vals.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[vals[i],vals[j]]=[vals[j],vals[i]]}es.forEach((e,q)=>w[e]=vals[q])}}
  // код KC: каналы → PN → KC, верхние 10% каждой стороны, градуировано над порогом
  code(chs,out=new Float32Array(this.mb.nKC)){
    const mb=this.mb,d=this.drive;d.fill(0);
    for(const ch of chs)for(const s of [0,1]){const ed=mb.pnEdges.get(this.nose[s][ch]);for(let q=0;q<ed.length;q+=2)d[ed[q]]+=ed[q+1]}
    out.fill(0);
    for(const s of [0,1]){const vals=[];for(let k=0;k<mb.nKC;k++)if(mb.kcSide[k]===s&&d[k]>0)vals.push(d[k]);
      const nSide=mb.kcSide.reduce((a,x)=>a+(x===s?1:0),0),K=Math.max(1,Math.floor(nSide*this.sp));if(!vals.length)continue;
      vals.sort((a,b)=>b-a);const thr=vals[Math.min(K,vals.length)-1]*0.999,top=vals[0];const lo=vals[Math.min(K,vals.length-1)]||0;
      for(let k=0;k<mb.nKC;k++)if(mb.kcSide[k]===s&&d[k]>=thr)out[k]=(d[k]-lo)/(top-lo+1e-9)}
    return out;
  }
  value(a){const mb=this.mb,w=this.w;let v=0;for(let k=0;k<mb.nKC;k++){const x=a[k];if(!x)continue;for(let e=mb.kOff[k];e<mb.kOff[k+1];e++)v+=mb.c[mb.tgt[e]]*w[e]*x}return v/this.Z}
  // дофамин: δ>0 — PAM ослабляет избегание (и пауза PPL1 усиливает приближение); δ<0 — наоборот. Веса ≥ 0.
  learn(a,delta){if(this.block||!delta)return;const mb=this.mb,w=this.w;let nn=0;
    for(let k=0;k<mb.nKC;k++){const x=a[k];if(!x)continue;for(let e=mb.kOff[k];e<mb.kOff[k+1];e++)if(mb.c[mb.tgt[e]])nn+=x*x}
    if(!nn)return;const step=this.lr*delta*this.Z/nn;
    for(let k=0;k<mb.nKC;k++){const x=a[k];if(!x)continue;for(let e=mb.kOff[k];e<mb.kOff[k+1];e++){const cc=mb.c[mb.tgt[e]];if(!cc)continue;const nw=w[e]+step*x*cc;w[e]=nw>0?nw:0}}}
}
// Партия: на каждом ходе муха «нюхает» каждый вариант (каналы послесостояния) и берёт лучшую валентность.
export function playMB(game,fly,seed,{train=false,eps=0.05,random=false,maxMoves=300}={}){
  game.reset(seed);let prev=null,moves=0;const R=fly.R;
  while(true){const cands=game.candidates();if(!cands.length)break;let i,code;
    if(random){i=Math.floor(R()*cands.length)}
    else{const codes=cands.map(cn=>fly.code(cn.channels));const vs=codes.map(a=>fly.value(a));
      if(train&&R()<eps)i=Math.floor(R()*cands.length);else{let b=-Infinity,ix=[];vs.forEach((v,j)=>{if(v>b+1e-12){b=v;ix=[j]}else if(Math.abs(v-b)<=1e-12)ix.push(j)});i=ix[Math.floor(R()*ix.length)]}
      code=codes[i];if(train&&prev){fly.learn(prev.code,prev.r+fly.gamma*vs[i]-prev.v)}prev={code,v:vs[i],r:0}}
    const out=game.pick(i);moves++;if(prev)prev.r=out.reward;
    if(!out.done&&moves>=maxMoves){if(train&&prev)fly.learn(prev.code,prev.r+fly.gamma*prev.v-prev.v);break}
    if(out.done){if(train&&prev)fly.learn(prev.code,prev.r-prev.v);break}}
  return {...game.result(),moves};
}
