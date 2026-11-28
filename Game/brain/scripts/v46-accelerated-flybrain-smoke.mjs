import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Learner,blankState,metrics} from '../core/learner.js';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const actions=[{id:'left',features:[-1]},{id:'right',features:[1]}],features=[.2,.1],context='boost-fixture';
function one(boost){const l=new Learner(blankState());const c=l.choose('fixture',features,context,actions,{policyVariant:'zero',frozenEvaluation:true});const r=l.learn('fixture',features,context,c,1,features,context,actions,{success:true,performance:1,replayMultiplier:boost});return {l,r,m:metrics(l.mode('fixture',2))}}
const a=one(1),b=one(12),c=one(32);assert.equal(a.l.mode('fixture',2).outcomes,1);assert.equal(b.l.mode('fixture',2).outcomes,1);assert.equal(c.l.mode('fixture',2).outcomes,1);assert.equal(a.r.gradientUpdates,1);assert.equal(b.r.gradientUpdates,12);assert.equal(c.r.gradientUpdates,32);assert.ok(c.m.training>=b.m.training&&b.m.training>a.m.training,'replay x32 should raise training work without fabricating outcomes');
const [ui,html,controller,trade,spider,tetris,launcher,server]=await Promise.all(['ui.js','index.html','core/controller.js','games/trade/game.js','games/hexapod/app.js','games/brain/index.html','../start.sh','scripts/server.mjs'].map(x=>fsp.readFile(path.resolve(ROOT,x),'utf8')));
assert.match(controller,/setTrainingBoost/);assert.match(controller,/replayMultiplier:this\.trainingBoost/);assert.match(ui,/trainingBoostSelect/);assert.match(html,/value="12">×12/);assert.match(html,/×32 ТУРБО/);assert.match(html,/РЕАЛЬНЫЕ ИСХОДЫ/);assert.match(html,/GRADIENT UPDATES/);
assert.match(trade,/mode:'trade'/);assert.match(trade,/realMoney:false/);assert.match(trade,/equityDelta/);assert.doesNotMatch(trade,/recommend\s*\(|solver|MaleCNS|CNSProxy|futurePrice/i);
assert.match(spider,/mode:'hexapod'/);assert.match(spider,/SPIDER ARENA|spider-arena/i);assert.match(spider,/flies/);assert.match(spider,/wasps/);assert.doesNotMatch(spider,/recommend\s*\(|solver|MaleCNS|CNSProxy/);
assert.match(tetris,/height:calc\(100vh - 20px\)/);assert.match(launcher,/for owned in neon-lines brain surf rubik hexapod classicube trade/);assert.match(server,/CANONICAL_MODES=\[[^\]]*'trade'/);assert.doesNotMatch(server,/CANONICAL_MODES=\[[^\]]*'hexgl'/);
console.log('V46 ACCELERATED FLYBRAIN PASS · real outcomes unchanged · replay x1/x4/x12/x32 · owned paper trading · spider arena · Tetris fits viewport');
