// Уворот по пути налёта: настоящий подграф против 20 перемешанных, К2 (DN выкл), К3 (глаз выкл). N=30 партий, зёрна 1..30.
import fs from 'fs';import {loadGraph} from '../node-load.mjs';import {extractPath,scramblePath} from '../path.mjs';import {PathPlayer} from '../path-player.mjs';
import {playEpisode} from '../platform.mjs';import {makeDodge,bots} from '../games/dodge.mjs';
const N=+(process.env.N||30),NSH=+(process.env.NSH||20);const game=makeDodge();const g=loadGraph();const p=extractPath(g);
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length,sd=a=>{const m=mean(a);return Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-1))};
const t0=Date.now();const log=(...a)=>console.log(`[${((Date.now()-t0)/1000).toFixed(0)}с]`,...a);const out={at:new Date().toISOString(),N,NSH,nodes:p.n,edges:p.tg.length};
function run(path,{eyeOff=null,silenceDN=false}={}){const pl=new PathPlayer(path,{seed:11});const cal=pl.calibrate();pl.eyeOff=eyeOff;  // калибровка — с обоими глазами
  if(silenceDN)path.dn.forEach(k=>pl.lif.silenced[k]=1);
  const choose=(gm)=>pl.choose(gm);
  const h=[];for(let s=1;s<=N;s++)h.push(playEpisode(game,{reset:()=>pl.reset(),choose},s).hits);return {hits:+mean(h).toFixed(2),sd:+sd(h).toFixed(2),calib:cal}}
out.K0={};for(const [k,b] of Object.entries(bots)){const h=[];for(let s=1;s<=N;s++)h.push(playEpisode(game,b(s+1000),s).hits);out.K0[k]=+mean(h).toFixed(2)}log('К0',JSON.stringify(out.K0));
out.real=run(p);log('настоящий',JSON.stringify(out.real));
out.K2=run(p,{silenceDN:true});log('К2 DN выкл',JSON.stringify(out.K2));
out.K3L=run(p,{eyeOff:'L'});log('К3 без левого',JSON.stringify(out.K3L));out.K3R=run(p,{eyeOff:'R'});log('К3 без правого',JSON.stringify(out.K3R));
const save=()=>fs.writeFileSync('reports-k/path-partial.json',JSON.stringify(out,null,1));save();
out.shuf=[];for(let k=0;k<NSH;k++){const r=run(scramblePath(p,201+k));out.shuf.push(r);log('перемешанный',201+k,JSON.stringify(r));save()}
const hs=out.shuf.map(x=>x.hits).sort((a,b)=>a-b);out.K1={real:out.real.hits,shufMin:hs[0],shufP5:hs[Math.floor(0.05*hs.length)],shufMedian:hs[hs.length>>1],outside:out.real.hits<hs[0]||out.real.hits>hs[hs.length-1]};
log('К1',JSON.stringify(out.K1));fs.writeFileSync(`reports-k/path-${out.at.replace(/[:.]/g,'-')}.json`,JSON.stringify(out,null,1));log('ГОТОВО');
