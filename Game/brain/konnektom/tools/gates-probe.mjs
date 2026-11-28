import fs from 'fs';import {loadGraph} from '../node-load.mjs';import {shuffled} from '../core.mjs';import {loomProbe} from './probe-loom.mjs';
const g=loadGraph();const out={at:new Date().toISOString()};const f=x=>JSON.stringify(x,(k,v)=>typeof v==='number'?+v.toFixed(4):v);
out.real=loomProbe(g);console.log('настоящий',f(out.real));
out.eyeL=loomProbe(g,{eyeOff:'L'});console.log('без левого',f(out.eyeL));
out.eyeR=loomProbe(g,{eyeOff:'R'});console.log('без правого',f(out.eyeR));
out.dnOff=loomProbe(g,{silenceDN:true});console.log('DN выкл',f(out.dnOff));
out.shuf=[];for(let k=0;k<20;k++){const r=loomProbe(shuffled(g,101+k));out.shuf.push(r);console.log('перемешанный',101+k,'A',r.A.toFixed(4),'B',r.B.toFixed(4))}
const A=out.shuf.map(x=>x.A).sort((a,b)=>a-b);out.K1={Areal:out.real.A,Ashuf:[A[0],A[19]],outside:out.real.A<A[0]||out.real.A>A[19]};console.log('К1 проба',f(out.K1));
fs.writeFileSync('reports-k/probe-'+out.at.replace(/[:.]/g,'-')+'.json',JSON.stringify(out,null,1));
