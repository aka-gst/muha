// Уровни обученности по числу ХОДОВ обучения (в Тетколоре муха уже после 1 партии набирает ~1000 из ~1250 — по партиям уровни
// не различаются). Та же муха (зерно 7, то же обучение), снимок после K первых обучающих ходов партии 10001. Сила — медиана
// поединка на 200 зёрнах 960000… (как в urovni-obuchennosti.mjs). Запуск: node tools/urovni-hody.mjs <igra> <K1,K2,…>
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const {MBFly,playMB,fromData,wToB64}=await import(path.join(ROOT,'web/muha/mb-fly.mjs'));
const N=await import(path.join(ROOT,'web/muha/mb-noses.mjs'));const sim=await import(path.join(ROOT,'judge/muha-sim.mjs'));
const D=JSON.parse(fs.readFileSync(path.join(ROOT,'web/muha/mb-data.json'),'utf8'));
const [igra,spisok]=process.argv.slice(2);const mb=fromData(D.circuit),NOS=igra==='tetcolor'?N.TET:N.LINES,mk=igra==='tetcolor'?N.makeTetNose:N.makeLinesNose;
const sila=w=>{const v=[];for(let s=960000;s<960200;s++)v.push(sim.flyGame(igra,{w},s).score);v.sort((a,b)=>a-b);return {median:v[100],q1:v[50],q3:v[150]}};
const OUT='/Users/gst/dev/trash/muha-urovni';fs.mkdirSync(OUT,{recursive:true});const res=[];
for(const K of spisok.split(',').map(Number)){const g=mk(),f=new MBFly(mb,{channels:NOS.channels,seed:7});playMB(g,f,10001,{train:true,maxMoves:K});
  fs.writeFileSync(`${OUT}/${igra}-hody-${K}.b64`,wToB64(f.w));const s=sila(f.w);res.push({hodov:K,...s});console.error(igra,'ходов',K,JSON.stringify(s))}
console.log(JSON.stringify({igra,urovni:res}))
