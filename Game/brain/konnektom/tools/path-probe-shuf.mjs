// ПОСЛЕ ФАКТА (не предрегистрировано): открытая проба налёта на настоящем и 20 перемешанных подграфах.
// A = ср.руль(шар слева) − ср.руль(шар справа): <0 — уводит от шара (бегство), >0 — к шару.
import fs from 'fs';import {loadGraph} from '../node-load.mjs';import {extractPath,scramblePath} from '../path.mjs';import {PathPlayer} from '../path-player.mjs';
const p=extractPath(loadGraph());const TH=[-40,-20,-8,8,20,40];
function probe(path){const pl=new PathPlayer(path,{seed:11});const r={};for(const th of TH){pl.reset();let s=0;for(let t=0;t<30;t++){const d=0.9-0.82*t/29;s+=pl.steerFor([{az:th,el:0,r:Math.atan(0.06/d)*180/Math.PI}])}r[th]=s/30}
  const m=a=>a.reduce((x,y)=>x+y,0)/a.length,L=m(TH.filter(t=>t<0).map(t=>r[t])),R=m(TH.filter(t=>t>0).map(t=>r[t]));return {A:+(L-R).toFixed(2),L:+L.toFixed(2),R:+R.toFixed(2)}}
const out={real:probe(p),shuf:[]};console.log('настоящий',JSON.stringify(out.real));
for(let k=0;k<20;k++){const r=probe(scramblePath(p,201+k));out.shuf.push(r);process.stdout.write(`${201+k}:A=${r.A} `)}
const A=out.shuf.map(x=>x.A).sort((a,b)=>a-b);out.summary={Areal:out.real.A,shufMin:A[0],shufMax:A[19],outside:out.real.A<A[0]||out.real.A>A[19]};console.log('\n',JSON.stringify(out.summary));
fs.writeFileSync('reports-k/path-probe.json',JSON.stringify(out,null,1));
