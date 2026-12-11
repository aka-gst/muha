// Лестница экрана роста (muha/rost.mjs LESTNICA): средние очки поединка уровней на тех же 6 раскладах 960000…5, что меряет rost-worker.js.
// Сравнивать твою муху можно только с числами, снятыми тем же способом (11.12: медиана 200 зёрен против среднего 6 давала вехи после 26 партий вместо 100).
// Запуск: node tools/rost-lestnica.mjs [зёрен=6]
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';const W=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../web/muha')+'/';
const {MBFly,playMB,fromData,wFromB64}=await import(W+'mb-fly.mjs');const N=await import(W+'mb-noses.mjs');const {FLY_MOVES}=await import(W+'duel-core.mjs');
const D=JSON.parse(fs.readFileSync(W+'mb-data.json','utf8'));const mb=fromData(D.circuit);const n=+process.argv[2]||6;
for(const igra of ['lines','tetcolor']){const NOS=igra==='tetcolor'?N.TET:N.LINES,g=igra==='tetcolor'?N.makeTetNose():N.makeLinesNose();
 const ur=fs.readdirSync(W+'urovni').filter(f=>f.startsWith(igra)).map(f=>[f,wFromB64(JSON.parse(fs.readFileSync(W+'urovni/'+f,'utf8')).weights)]);
 for(const [nm,w] of [['nov',null],...ur,['polnaya',wFromB64(D.games[igra].weights)]]){const f=new MBFly(mb,{channels:NOS.channels,seed:7});if(w)f.w=w;
  const v=[];for(let s=960000;s<960000+n;s++)v.push(playMB(g,f,s,{maxMoves:FLY_MOVES[igra]}).score);console.log(igra,nm,'среднее',(v.reduce((a,b)=>a+b)/n).toFixed(1),JSON.stringify(v))}}
