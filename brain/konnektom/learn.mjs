// Обучение поверх замороженного графа. Граф (цели, синапсы, знаки) не меняется — проверяется хешем (К6).
//
// ReadoutLearner — обучаемый выход на активности нисходящих (DN). Честная подпись:
//   «учится выход, граф заморожен». Такой выход учится и на перемешанном графе (резервуар) —
//   поэтому всегда меряется рядом с перемешанным, и если они равны, на экране пишется «здесь играет резервуар графа».
// Правило — три фактора (REINFORCE с шумом): Δw_i = η·(R − R̄)·e_i, e_i — след ξ·x_i, ξ — шум руля (поиск).
// Сигнал награды R — это сигнал дофамина: R>0 — PAM, R<0 — PPL1. В этой версии он считается из награды игры,
// а не из активности DAN-нейронов графа (так и подписано).
import {rng} from './core.mjs';
export class ReadoutLearner{
  constructor(player,{eta=0.02,sigma=0.15,lambda=0.9,seed=1,init='anatomy'}={}){
    this.p=player;const M=player.g.meta,S=i=>M.sides[M.sideIdx[i]];
    this.dn=M.groups.descending;this.n=this.dn.length;
    this.w=new Float32Array(this.n);if(init==='anatomy')this.dn.forEach((i,k)=>this.w[k]=S(i)==='L'?1:S(i)==='R'?-1:0);
    this.e=new Float32Array(this.n);this.x=new Float32Array(this.n);this.R=rng(seed);
    this.eta=eta;this.sigma=sigma;this.lambda=lambda;this.base=0;this.train=true;this.updates=0;
  }
  gauss(){const u=this.R()||1e-9,v=this.R();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)}
  reset(){this.p.reset();this.e.fill(0)}
  choose(game){
    const p=this.p;p.see(game.view());p.brain.run(p.o.stepsPerTick);const r=p.brain.r;
    let s=0;for(let k=0;k<this.n;k++){const x=r[this.dn[k]];this.x[k]=x;s+=this.w[k]*x}
    const xi=this.train?this.sigma*this.gauss():0,steer=s+xi;p.lastSteer=steer;
    if(this.train)for(let k=0;k<this.n;k++)this.e[k]=this.lambda*this.e[k]+xi*this.x[k];
    return Math.abs(steer)<p.o.dead?1:(steer>0?0:2);
  }
  reward(R){if(!this.train)return;const d=R-this.base;this.base+=0.01*(R-this.base);if(d===0)return;
    for(let k=0;k<this.n;k++)this.w[k]+=this.eta*d*this.e[k];this.updates++}
}
