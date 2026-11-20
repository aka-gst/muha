import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {inspectSourceText,buildAutoProfile} from './game-folder-discovery.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const sample=`<canvas id="game"></canvas><div id="score">Score: 0</div><div id="lives">Lives: 3</div><script>addEventListener('keydown',e=>{if(e.key==='a'){} if(e.key==='d'){} if(e.code==='Space'){} }); function gameOver(){}</script>`;
const one=inspectSourceText(sample);assert.ok(one.keys.some(x=>x.code==='KeyA'));assert.ok(one.keys.some(x=>x.code==='KeyD'));assert.ok(one.keys.some(x=>x.code==='Space'));assert.ok(one.metrics.some(x=>x.kind==='score'));assert.ok(one.metrics.some(x=>x.kind==='lives'));assert.equal(one.policyRisk,false);
const risk=inspectSourceText(`function autoplay(){} function recommendMove(){}`);assert.equal(risk.policyRisk,true);
const files=[{rel:'index.html',full:'index.html'}];const profile=await buildAutoProfile(files,async()=>sample);assert.ok(profile.confidence>=50);assert.equal(profile.learningReady,true);assert.ok(profile.rewardConfidence>0);
const [index,ui,server,adapter,sensorium,conditioning,competition]=await Promise.all(['index.html','ui.js','scripts/server.mjs','external-adapter.js','games/sensorium/game.js','games/conditioning/game.js','games/competition/game.js'].map(x=>fs.readFile(path.join(ROOT,x),'utf8')));
assert.match(index,/id="ccOpenFlybox"/);assert.match(index,/«Научи Муху этой HTML-игре»/);assert.match(ui,/id:'sensorium'/);assert.match(ui,/id:'conditioning'/);assert.match(ui,/id:'competition'/);assert.match(server,/buildAutoProfile/);assert.match(server,/56\.0\.0-school-insight/);assert.match(adapter,/__FlyBoxAutoProfile/);assert.match(adapter,/REWARD NOT PROVEN/);assert.match(adapter,/learningEnabled/);
for(const [name,src,mode] of [['sensorium',sensorium,'sensorium'],['conditioning',conditioning,'conditioning'],['competition',competition,'competition']]){assert.match(src,new RegExp(`mode:'${mode}'`));for(const fn of ['observe','act','evaluate'])assert.match(src,new RegExp(`async ${fn}\\(`));assert.doesNotMatch(src,/recommendMove|bestMove|perfectMove|MaleCNS|policyWinner|autoplay/i,`${name} contains hidden policy marker`)}
console.log('V48 FOLDER AUTO-ADAPT + SENSORIUM SMOKE OK');
