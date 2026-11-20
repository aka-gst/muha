// Web Worker «настоящий мозг мухи»: грузит коннектом, играет уворот кадр за кадром, шлёт состояние на экран.
import {loadGraphWeb} from './web-load.mjs';import {shuffled,hashArr} from './core.mjs';
import {FlyPlayer} from './platform.mjs';import {makeDodge} from './games/dodge.mjs';
let G=null,graphs={};const game=makeDodge();
function graph(kind){if(kind==='real')return G;if(!graphs[kind])graphs[kind]=shuffled(G,101);return graphs[kind]}
let running=null;
self.onmessage=async(e)=>{const m=e.data;
  if(m.type==='init'){try{const t0=performance.now();G=await loadGraphWeb(m.base,5,(got,total)=>self.postMessage({type:'progress',got,total}));
      self.postMessage({type:'ready',n:G.n,m:G.m,ms:Math.round(performance.now()-t0),hash:hashArr(G.tg)})}catch(err){self.postMessage({type:'error',message:String(err&&err.message||err)})}}
  if(m.type==='play'){running={stop:false};const run=running;const p=new FlyPlayer(graph(m.brain||'real'),{eyeOff:m.eyeOff||null});
    game.reset(m.seed||1);p.reset();let t=0,done=false;const t0=performance.now();
    while(!done&&!run.stop){p.see(game.view());const a=p.act();const r=game.step(a);done=r.done;t++;
      const st=game.state();self.postMessage({type:'frame',t,fx:st.fx,objs:st.objs.map(o=>[o.x,o.y]),a,steer:p.lastSteer,hits:game.result().hits,events:r.events,active:p.brain.qn});
      await new Promise(res=>setTimeout(res,m.delay??16))}
    self.postMessage({type:'done',result:game.result(),msPerTick:(performance.now()-t0)/Math.max(1,t)})}
  if(m.type==='stop'&&running)running.stop=true;
};
