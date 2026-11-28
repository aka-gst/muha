// Ворота К0–К3 на увороте. Пишет reports-k/gates-<время>.json. Однопоточно, Мак не грузить параллельно.
import fs from 'fs';import {loadGraph} from '../node-load.mjs';import {shuffled} from '../core.mjs';
import {FlyPlayer,flyChooser,playEpisode} from '../platform.mjs';import {makeDodge,bots} from '../games/dodge.mjs';
const N=+(process.env.N||30),NSH=+(process.env.NSH||20),SEEDS=Array.from({length:N},(_,i)=>i+1);
const game=makeDodge();const g=loadGraph();
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length,sd=a=>{const m=mean(a);return Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-1))};
function nearestSide(gm){const {fx,objs}=gm.state(),C=gm.C;let best=null;for(const o of objs){const dy=o.y-C.flyY;if(dy<=0||dy>0.6)continue;if(!best||o.y<best.y)best=o}if(!best)return 0;const dx=best.x-fx;return Math.abs(dx)<0.02?0:Math.sign(dx)}
function runFly(graph,opts={}){const p=new FlyPlayer(graph,opts);const hits=[],L=[],R=[];
  for(const s of SEEDS){hits.push(playEpisode(game,{reset:()=>p.reset(),choose:(gm)=>{p.see(gm.view());const a=p.act();const sd=nearestSide(gm);if(sd<0)L.push(p.lastSteer);else if(sd>0)R.push(p.lastSteer);return a}},s).hits)}
  return {hits:mean(hits),hitsSd:sd(hits),steerL:mean(L),steerR:mean(R),LR:mean(L)-mean(R),nL:L.length,nR:R.length};}
const out={at:new Date().toISOString(),N,NSH};const t0=Date.now();const log=(...a)=>console.log(`[${((Date.now()-t0)/1000).toFixed(0)}с]`,...a);
// К0
out.K0={};for(const [k,b] of Object.entries(bots)){const h=SEEDS.map(s=>playEpisode(game,b(s+1000),s).hits);out.K0[k]={mean:mean(h),sd:sd(h)}}log('К0',JSON.stringify(out.K0));
// настоящий
out.real=runFly(g);log('настоящий',JSON.stringify(out.real));
// К2
out.K2=runFly(g,{silenceDN:true});log('К2 DN выкл',JSON.stringify(out.K2));
// К3
out.K3L=runFly(g,{eyeOff:'L'});log('К3 левый глаз выкл',JSON.stringify(out.K3L));
out.K3R=runFly(g,{eyeOff:'R'});log('К3 правый глаз выкл',JSON.stringify(out.K3R));
fs.writeFileSync(`reports-k/gates-partial.json`,JSON.stringify(out,null,1));
// К1
out.shuffled=[];for(let k=0;k<NSH;k++){const r=runFly(shuffled(g,101+k));out.shuffled.push(r);log('перемешанный',101+k,JSON.stringify(r));fs.writeFileSync(`reports-k/gates-partial.json`,JSON.stringify(out,null,1))}
const lr=out.shuffled.map(x=>x.LR).sort((a,b)=>a-b),hh=out.shuffled.map(x=>x.hits).sort((a,b)=>a-b);
out.K1={LRreal:out.real.LR,LRshuf:[lr[0],lr[lr.length-1]],LRoutside:out.real.LR<lr[0]||out.real.LR>lr[lr.length-1],hitsReal:out.real.hits,hitsShuf:[hh[0],hh[hh.length-1]],hitsOutside:out.real.hits<hh[0]||out.real.hits>hh[hh.length-1]};
log('К1',JSON.stringify(out.K1));
fs.writeFileSync(`reports-k/gates-${out.at.replace(/[:.]/g,'-')}.json`,JSON.stringify(out,null,1));
