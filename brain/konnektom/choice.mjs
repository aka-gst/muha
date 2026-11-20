// Игры «выбор из вариантов» (Линии, Тетколор): адаптер даёт варианты хода, у каждого — датчики 0..1.
// Контракт адаптера:
//   id, title, motor:'choose'
//   reset(seed); candidates() → [{id, sense:number[]}]; pick(index) → {reward, done}; result() → {score, higherIsBetter:true}
// Муха видит вариант: датчик k — тёмное пятно в своей точке поля зрения (азимут по k, элевация 0, радиус 8°),
// затемнение = значение датчика. Граф прогоняется с нуля steps тактов; ценность = Σ w·DN (обучаемый выход).
// Контроль «без графа»: тот же выход прямо на датчиках (graph=null).
import {Brain,rng} from './core.mjs';import {buildRetina,renderDisks} from './retina.mjs';

export function sensorDisks(sense){const K=sense.length;return sense.map((v,k)=>({az:-80+160*(k+0.5)/K,el:0,r:8,dark:Math.max(0,Math.min(1,v))}))}

export class ChoiceFly{
  constructor(g,{steps=8,drive=1.5,eta=0.05,gamma=0.6,seed=1,silenceDN=false,quant=0.05}={}){
    this.g=g;this.steps=steps;this.drive=drive;this.eta=eta;this.gamma=gamma;this.R=rng(seed);this.quant=quant;
    this.cache=new Map();this.train=true;this.calls=0;this.hits=0;
    if(g){this.brain=new Brain(g);this.ret=buildRetina(g.meta);this.dn=g.meta.groups.descending;this.dim=this.dn.length;this.silenceDN=silenceDN}
    this.w=null;this.b=0;
  }
  // признаки варианта: ответ нисходящих на картинку датчиков (или сами датчики без графа)
  features(sense){
    const key=sense.map(v=>Math.round(v/this.quant)).join(',');let f=this.cache.get(key);this.calls++;
    if(f){this.hits++;return f}
    if(!this.g){f=Float32Array.from(sense)}
    else{const b=this.brain;b.reset();if(this.silenceDN)b.silence(this.dn);
      const v=renderDisks(this.ret,sensorDisks(sense));for(let j=0;j<this.ret.n;j++)if(v[j]>0)b.setExt(this.ret.idx[j],v[j]*this.drive);
      b.run(this.steps);f=new Float32Array(this.dn.length);for(let k=0;k<this.dn.length;k++)f[k]=b.r[this.dn[k]]}
    if(!this.w)this.w=new Float32Array(f.length);
    if(this.cache.size<200000)this.cache.set(key,f);return f;
  }
  value(f){let s=this.b;for(let k=0;k<f.length;k++)s+=this.w[k]*f[k];return s}
  // выбор: лучший по ценности, ничьи — случайно (необученная муха = случайные законные ходы); при обучении ε-поиск
  choose(cands,eps=0){
    const fs=cands.map(c=>this.features(c.sense));if(this.train&&this.R()<eps)return {i:Math.floor(this.R()*cands.length),fs};
    let best=-Infinity,ix=[];fs.forEach((f,i)=>{const v=this.value(f);if(v>best+1e-9){best=v;ix=[i]}else if(Math.abs(v-best)<=1e-9)ix.push(i)});
    return {i:ix[Math.floor(this.R()*ix.length)],fs,best};
  }
  // TD(0) по послесостоянию: цель = награда + γ·лучшая ценность следующего выбора
  learn(f,reward,nextBest){if(!this.train)return;const target=reward+this.gamma*(nextBest??0),err=Math.max(-2,Math.min(2,target-this.value(f)));
    let nn=1e-6;for(let k=0;k<f.length;k++)nn+=f[k]*f[k];const lr=this.eta/nn;for(let k=0;k<f.length;k++)this.w[k]+=lr*err*f[k];this.b+=this.eta*0.1*err}
}

export function playChoice(game,fly,seed,{eps=0,maxMoves=300}={}){
  game.reset(seed);let prev=null,moves=0,done=false;
  while(!done&&moves<maxMoves){const cands=game.candidates();if(!cands.length)break;
    const c=fly.choose(cands,eps);if(prev)fly.learn(prev.f,prev.r,c.best??fly.value(c.fs[c.i]));
    const out=game.pick(c.i);prev={f:c.fs[c.i],r:out.reward};done=out.done;moves++}
  if(prev)fly.learn(prev.f,prev.r,0);
  return {...game.result(),moves};
}
