// Сторож копии правил (условие Рта 21.11): судья — копия правил его игр, сверенная с игрой на записанных партиях
// (zapis-partiy.cjs, sverka-muhi.cjs). Если game.js Линий или app/page.tsx Тетколора изменились — сверка устарела,
// и правка Сергея могла бы молча начать отклонять честные рекорды. Тогда сторож падает (код 1), пока судью не
// перепроверят и не запишут новые хеши: node judge/storozh-pravil.mjs --zapisat (только после зелёной сверки).
// Источник: ветка/коммит в репо игр (по умолчанию origin/main; до слияния веток — REF=muha-zerno).
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {execFileSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url)),G=process.env.GAMES_DIR||path.join(process.env.HOME,'dev/_games'),REF=process.env.REF||'origin/main';
const FILES=[['lines',path.join(G,'neon-lines'),'Game/game.js'],['tetcolor',path.join(G,'tetcolor-columns'),'app/page.tsx']];
const ZAPIS=path.join(HERE,'pravila-igr.json');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function seychas(){const out={};for(const [g,repo,f] of FILES){try{execFileSync('git',['fetch','-q','origin'],{cwd:repo,stdio:'ignore'})}catch{}
  out[g]={fayl:f,ref:REF,sha:sha(execFileSync('git',['show',`${REF}:${f}`],{cwd:repo,maxBuffer:1<<26}))}}return out}
const now=seychas();
if(process.argv.includes('--zapisat')){fs.writeFileSync(ZAPIS,JSON.stringify({sverka:'zapis-partiy.cjs 24/24 + sverka-muhi.cjs',data:new Date().toISOString().slice(0,10),...now},null,1));console.log('записано',ZAPIS);process.exit(0)}
const was=JSON.parse(fs.readFileSync(ZAPIS,'utf8'));let bad=0;
for(const [g] of FILES){const ok=was[g].sha===now[g].sha;if(!ok)bad++;console.log(`${g}: ${now[g].fayl} @ ${REF} ${ok?'тот же, что при сверке судьи':'ИЗМЕНИЛСЯ после сверки судьи — перепроверь судью (judge/zapis-partiy.cjs) и запиши хеш заново'}`)}
process.exit(bad?1:0);
