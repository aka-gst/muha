// Игра-уворот. Муха внизу поля смотрит вверх; сверху падают тёмные шары. Задевать нельзя.
// Действия: влево / стоять / вправо. Награда: −1 за попадание, +0.1 за пролетевший мимо рядом шар.
import {rng} from '../core.mjs';
export function makeDodge(cfg={}){
  const C={ticks:600,spawnEvery:15,objR:0.06,flyR:0.03,flyY:0.05,fall:0.015,speed:0.025,...cfg};
  let R,fx,objs,t,hits,passed,near,lastEvents;
  const g={id:'dodge',title:'Уворот',actions:['влево','стоять','вправо'],motor:'steer',C,
    reset(seed){R=rng(seed*7919+13);fx=0.5;objs=[];t=0;hits=0;passed=0;near=0;lastEvents=[]},
    view(){const disks=[];for(const o of objs){const dx=o.x-fx,dy=o.y-C.flyY;if(dy<=0)continue;const d=Math.hypot(dx,dy);
      disks.push({az:Math.atan2(dx,dy)*180/Math.PI,el:0,r:Math.atan(C.objR/d)*180/Math.PI,dark:1})}return {disks}},
    step(a){
      fx=Math.min(0.97,Math.max(0.03,fx+(a-1)*C.speed));
      // шар целится в муху (±0.15), чтобы стенка не спасала: уворот обязателен
      if(t%C.spawnEvery===0){const u=R()+R()+R()-1.5;objs.push({x:Math.min(0.97,Math.max(0.03,fx+u*0.2)),y:1.0})}
      let reward=0;lastEvents=[];
      for(const o of objs){const y0=o.y;o.y-=C.fall;
        if(y0>C.flyY&&o.y<=C.flyY){const dx=Math.abs(o.x-fx);if(dx<C.objR+C.flyR){hits++;reward-=1;lastEvents.push('hit')}else{passed++;if(dx<0.2){near++;reward+=0.1}}}}
      objs=objs.filter(o=>o.y>-0.05);t++;
      return {reward,done:t>=C.ticks,events:lastEvents};
    },
    state(){return {fx,objs,t}},
    result(){return {score:hits,hits,passed,near,higherIsBetter:false}}
  };return g;
}
// Боты для К0: случайный, стоячий, хороший (уходит от ближайшей угрозы в своей полосе).
export const bots={
  random:(seed)=>{const R=rng(seed);return {choose:()=>Math.floor(R()*3)}},
  stay:()=>({choose:()=>1}),
  wall:()=>({choose:()=>0}),   // отрицательный контроль: жмётся к левой стенке
  good:()=>({choose:(g)=>{const {fx,objs}=g.state(),C=g.C;let best=null;for(const o of objs){if(o.y<C.flyY)continue;const dx=o.x-fx;if(Math.abs(dx)<C.objR+C.flyR+0.03&&(!best||o.y<best.y))best=o}
    if(!best)return 1;const dx=best.x-fx;if(fx<0.12)return 2;if(fx>0.88)return 0;return dx>0?0:2}})
};
