// Грибовидное тело мухи — вычисление и обучение (браузер и Node, без зависимостей).
// Связи PN→KC, KC→MBON, числа синапсов и валентность MBON (по синапсам DAN→MBON) — из MaleCNS v1.0
// (HHMI Janelia FlyEM / Cambridge LMB / Google, CC BY 4.0); собирает их brain/konnektom/mb.mjs (buildMB)
// или читает muha/mb-data.json (fromData). Ручное: «нос», верхние 10% KC (замена APL), ошибка предсказания.
// Схема — по 20fly8 (dtecx, MIT) на FlyWire.
export function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// mb из JSON: {pn:{0:[ids],1:[ids]}, pnEdges:{id:[kc,w,...]}, nKC, kcSide:[..], kOff:[..], tgt:[..], w0:[..], c:[..], nMBON}
export function fromData(d){const pnEdges=new Map();for(const [k,v] of Object.entries(d.pnEdges))pnEdges.set(+k,Int32Array.from(v));
  return {pn:{0:d.pn[0],1:d.pn[1]},pnEdges,nKC:d.nKC,kcSide:Uint8Array.from(d.kcSide),kOff:Uint32Array.from(d.kOff),tgt:Uint16Array.from(d.tgt),w0:Float32Array.from(d.w0),c:Float32Array.from(d.c),nMBON:d.nMBON,counts:d.counts}}
export function toData(mb){const pnEdges={};for(const s of [0,1])for(const p of mb.pn[s])pnEdges[p]=Array.from(mb.pnEdges.get(p));
  return {pn:{0:mb.pn[0],1:mb.pn[1]},pnEdges,nKC:mb.nKC,kcSide:Array.from(mb.kcSide),kOff:Array.from(mb.kOff),tgt:Array.from(mb.tgt),w0:Array.from(mb.w0),c:Array.from(mb.c),nMBON:mb.nMBON,counts:mb.counts}}
// веса ↔ base64 (Float32)
export function wToB64(w){const u=new Uint8Array(w.buffer,w.byteOffset,w.byteLength);let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)}
export function wFromB64(b){const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new Float32Array(u.buffer)}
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
    // быстрый отбор верхних 10% стороны: числовая сортировка типизированного массива вместо сортировки с компаратором
    // (результат тот же бит в бит — сверено отпечатком tools/mb-fingerprint.mjs)
    if(!this.side)this.side=[0,1].map(s=>{const ix=[];for(let k=0;k<mb.nKC;k++)if(mb.kcSide[k]===s)ix.push(k);return Uint32Array.from(ix)});
    if(!this.vbuf)this.vbuf=new Float64Array(mb.nKC);
    for(const s of [0,1]){const ix=this.side[s],buf=this.vbuf;let n=0;for(let q=0;q<ix.length;q++){const v=d[ix[q]];if(v>0)buf[n++]=v}
      const K=Math.max(1,Math.floor(ix.length*this.sp));if(!n)continue;
      const asc=buf.subarray(0,n).sort(),at=i=>asc[n-1-i];   // at(i) — i-е по убыванию
      const thr=at(Math.min(K,n)-1)*0.999,top=at(0),lo=n>Math.min(K,n-1)?at(Math.min(K,n-1)):0;
      for(let q=0;q<ix.length;q++){const k=ix[q];if(d[k]>=thr)out[k]=(d[k]-lo)/(top-lo+1e-9)}}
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
