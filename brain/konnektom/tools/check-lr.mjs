import {playEpisode} from '../platform.mjs';import {makeDodge,bots} from '../games/dodge.mjs';
const game=makeDodge();
function nearestSide(gm){const {fx,objs}=gm.state(),C=gm.C;let best=null;for(const o of objs){const dy=o.y-C.flyY;if(dy<=0||dy>0.6)continue;if(!best||o.y<best.y)best=o}if(!best)return 0;const dx=best.x-fx;return Math.abs(dx)<0.02?0:Math.sign(dx)}
for(const [name,mk] of [['хороший',(g)=>bots.good().choose(g)],['к шару',(g)=>{const s=nearestSide(g);return s<0?0:s>0?2:1}],['случайный',null]]){
  const L=[],R=[];let rb=bots.random(5);
  for(let s=1;s<=10;s++)playEpisode(game,{choose:(gm)=>{const a=mk?mk(gm):rb.choose();const st=a===0?1:a===2?-1:0,sd=nearestSide(gm);if(sd<0)L.push(st);else if(sd>0)R.push(st);return a}},s);
  const m=a=>a.reduce((x,y)=>x+y,0)/a.length;console.log(name,'LR',(m(L)-m(R)).toFixed(3));
}
