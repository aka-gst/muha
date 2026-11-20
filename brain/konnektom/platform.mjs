// ПЛАТФОРМА: контракт игры и игрок «мозг мухи».
// Игра подключается адаптером, мозг не правится. Контракт адаптера:
//   id, title, actions: ['влево','стоять','вправо'] — имена действий
//   reset(seed)             — новая партия с фиксированным зерном
//   view() → {disks:[{az,el,r,dark}]}   что видит муха (градусы; az>0 — справа), рисуется на фоторецепторы
//   motor: 'steer'          — как читать действие: steer = рулёжка по нисходящим L/R
//   step(actionIndex) → {reward, done, event?}    награда идёт в дофамин (PAM — плюс, PPL1 — минус)
//   result() → {score, higherIsBetter, ...}       итог партии
import {Brain} from './core.mjs';import {buildRetina,renderDisks} from './retina.mjs';

export class FlyPlayer{
  // opts: stepsPerTick, drive (сила затемнения), dead (мёртвая зона руля), eyeOff:'L'|'R'|null, silenceDN
  constructor(g,opts={}){
    this.g=g;this.o={stepsPerTick:2,drive:1.5,dead:0.02,eyeOff:null,silenceDN:false,...opts};
    this.brain=new Brain(g,opts.brain||{});this.ret=buildRetina(g.meta);this.buf=new Float32Array(this.ret.n);
    const M=g.meta,S=i=>M.sides[M.sideIdx[i]];
    this.DNL=M.groups.descending.filter(i=>S(i)==='L');this.DNR=M.groups.descending.filter(i=>S(i)==='R');
    if(this.o.silenceDN)this.brain.silence(M.groups.descending);
    this.mask=new Uint8Array(this.ret.n).fill(1);
    if(this.o.eyeOff)for(let j=0;j<this.ret.n;j++)if(this.ret.side[j]===this.o.eyeOff)this.mask[j]=0;
    this.lastSteer=0;
  }
  reset(){this.brain.reset();if(this.o.silenceDN)this.brain.silence(this.g.meta.groups.descending)}
  see(view){const v=renderDisks(this.ret,view.disks||[],this.buf),d=this.o.drive;for(let j=0;j<this.ret.n;j++)this.brain.setExt(this.ret.idx[j],this.mask[j]*v[j]*d)}
  // рулёжка: ипсилатеральная (активны левые DN → влево), как DNa02 у мухи; задано анатомией до прогона
  act(){this.brain.run(this.o.stepsPerTick);const s=this.brain.sum(this.DNL)-this.brain.sum(this.DNR);this.lastSteer=s;return Math.abs(s)<this.o.dead?1:(s>0?0:2)}
}

export function playEpisode(game,chooser,seed,{onTick}={}){
  game.reset(seed);if(chooser.reset)chooser.reset();let done=false,t=0;
  while(!done){const a=chooser.choose(game);const r=game.step(a);done=r.done;if(onTick)onTick(game,a,r,t);t++}
  return game.result();
}
export const flyChooser=(player)=>({reset:()=>player.reset(),choose:(game)=>{player.see(game.view());return player.act()}});
