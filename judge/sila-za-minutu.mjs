// Сила мухи для строки над её полем — тем же бюджетом ходов, что в поединке (FLY_MOVES), на 200 зёрнах
// (960000…). Пишет медианы в mb-data.json → games[g].proof.sila. Обученная / новорождённая / случайные ходы не меряются.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {flyGame,FLY_MOVES} from './muha-sim.mjs';
const F=path.join(path.dirname(fileURLToPath(import.meta.url)),'..','web','muha','mb-data.json');const d=JSON.parse(fs.readFileSync(F,'utf8'));
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]},q=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(p*(s.length-1))]};
for(const g of ['lines','tetcolor']){const r={moves:FLY_MOVES[g],games:200,seeds:'960000…960199',date:'2026-11-21'};
  for(const sila of ['novorozhdennaya','obuchennaya']){const a=[];for(let s=0;s<200;s++)a.push(flyGame(g,sila,960000+s).score);r[sila]={median:med(a),q1:q(a,.25),q3:q(a,.75)}}
  d.games[g].proof.sila=r;console.log(g,JSON.stringify(r))}
fs.writeFileSync(F,JSON.stringify(d));
