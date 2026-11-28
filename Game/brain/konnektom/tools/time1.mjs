import {loadGraph} from '../node-load.mjs';import {FlyPlayer,flyChooser,playEpisode} from '../platform.mjs';import {makeDodge,bots} from '../games/dodge.mjs';
const g=loadGraph();const game=makeDodge();
for(const [k,b] of Object.entries(bots)){const r=[];for(let s=1;s<=10;s++)r.push(playEpisode(game,b(s),s).hits);console.log(k,r.join(' '))}
const p=new FlyPlayer(g);let acts=[0,0,0],steer=[];const t0=performance.now();
const res=playEpisode(game,flyChooser(p),1,{onTick:(gm,a)=>{acts[a]++;steer.push(p.lastSteer)}});
console.log('муха',res,'действия',acts,'мс',(performance.now()-t0).toFixed(0),'макс руль',Math.max(...steer.map(Math.abs)).toFixed(3));
