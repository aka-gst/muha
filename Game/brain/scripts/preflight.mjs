import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const req=['core/learner.js','core/controller.js','core/storage.js','games/neon-lines/index.html','games/neon-lines/flybox-adapter.mjs','games/brain/index.html','games/brain/game.js','games/surf/index.html'];
let ok=true;for(const f of req){const p=path.join(ROOT,f),exists=fs.existsSync(p),bytes=exists?(await fsp.stat(p)).size:0;console.log(`${exists&&bytes?'OK  ':'FAIL'} ${f} ${bytes} bytes`);if(!exists||!bytes)ok=false}
const learner=await fsp.readFile(path.join(ROOT,'core/learner.js'),'utf8');
const controller=await fsp.readFile(path.join(ROOT,'core/controller.js'),'utf8');
if(!/flybrain-dqn-local\/1/.test(learner)||/CNSProxy|cns-score/.test(controller)){console.error('FAIL ONE FlyBrain boundary');ok=false}else console.log('OK   ONE FlyBrain boundary: local DQN, no CNS decision path');
await fsp.mkdir(path.join(ROOT,'logs'),{recursive:true});await fsp.writeFile(path.join(ROOT,'logs/preflight.json'),JSON.stringify({ts:new Date().toISOString(),build:'56.0.0-school-insight',ok,engine:'flybrain-dqn-local/1',externalBrains:false,required:req},null,2)+'\n');
if(!ok)process.exit(2);console.log('PREFLIGHT OK · v44 ONE FLYBRAIN');
