import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const ok=m=>console.log('✓',m);
const required=[
 'index.html','ui.js','ui.css','core/controller.js','core/learner.js','core/learning-curve.js','core/storage.js','external-adapter.js',
 'scripts/server.mjs','scripts/preflight.mjs','scripts/v52-human-acceptance-smoke.mjs','scripts/v51-human-ui-smoke.mjs','scripts/v51_1-proof-boot-order-smoke.mjs','scripts/v50-ux-truth-smoke.mjs','scripts/v49-runtime-reward-proof-smoke.mjs','scripts/v49-learning-curve-smoke.mjs','scripts/v48-folder-autoadapt-smoke.mjs','scripts/v48-learning-proof-smoke.mjs','scripts/game-folder-discovery.mjs','scripts/v49-runtime-reward-proof-smoke.mjs','scripts/v49-learning-curve-smoke.mjs','scripts/v46-accelerated-flybrain-smoke.mjs','scripts/v46-owned-games-runtime-smoke.mjs','scripts/v45-evaluation-smoke.mjs','scripts/v45-server-persistence-smoke.mjs','scripts/v45-self-contained-smoke.mjs','scripts/v44_1-ui-boot-smoke.mjs','scripts/v44_1-ui-runtime-smoke.mjs',
 'scripts/core-agent-platform.mjs','scripts/core_platform.py','scripts/v43-core-platform-smoke.mjs','scripts/v43-model-broker-score-smoke.mjs','scripts/v43-http-core-smoke.mjs',
 'scripts/v49-http-autogame-smoke.mjs','scripts/v37-contracts-smoke.mjs','scripts/v37-gateway-capabilities-smoke.mjs','scripts/workflow-lab.test.mjs',
 'RELEASE_v52.md','RELEASE_v51_1.md','RELEASE_v51.md','RELEASE_v50.md','AUTO_GAME_ONBOARDING_v49.md','RELEASE_v49.md','games/odor/game.js','games/odor/index.html','games/follow/game.js','games/follow/index.html','games/sensorium/game.js','games/sensorium/index.html','games/conditioning/game.js','games/conditioning/index.html','games/competition/game.js','games/competition/index.html','GAME_ADAPTER_SDK_v47.md','GAME_ADAPTER_SDK_v48.md','FLY_RESEARCH_v47.md','FLY_RESEARCH_HARVEST_v48.md','COMMAND_CENTER_v48.md','RELEASE_v48.md','FLYBOX_BRIDGE_TEMPLATE_v47.js','games/neon-lines/lines-rules.mjs','games/neon-lines/flybox-adapter.mjs','games/neon-lines/tests-native.mjs','games/brain/game.js','games/surf/index.html','games/rubik/flybox-adapter.js','games/hexapod/app.js','games/trade/game.js','games/trade/index.html','games/classicube/index.html','games/classicube/ClassiCube.js','games/classicube/flybox-adapter.js','static/default.zip',
 'vendor/core-platform/ago/ago/repository.py','vendor/core-platform/eie/src/eie/engine.py','vendor/core-platform/capatrail/src/capatrail/scanner.py','vendor/core-platform/PROVENANCE.md'
];
for(const rel of required)assert.ok(fs.existsSync(path.join(ROOT,rel)),`missing shipped file: ${rel}`);
assert.ok(!fs.existsSync(path.join(ROOT,'core/cns.js')),'legacy CNS module must not ship');
assert.ok(!fs.existsSync(path.join(ROOT,'core/malecns')),'MaleCNS graph must not ship');
assert.ok(!fs.existsSync(path.join(ROOT,'games/neon-lines/lines-solver.mjs')),'Neon solver must not ship');
ok('required v52 files present; human acceptance + proof + runtime reward proof + auto folder adapter; legacy brain/solver modules absent');

const syntax=['ui.js','bridge-ui.js','workflow-ui.js','core-platform-ui.js','core/controller.js','core/learner.js','core/learning-curve.js','core/storage.js','external-adapter.js','scripts/server.mjs','scripts/preflight.mjs','scripts/v52-human-acceptance-smoke.mjs','scripts/v51-human-ui-smoke.mjs','scripts/evaluation-arena.mjs','scripts/skill-truth.mjs','scripts/core-agent-platform.mjs','scripts/v46-accelerated-flybrain-smoke.mjs','scripts/v46-owned-games-runtime-smoke.mjs','scripts/v48-folder-autoadapt-smoke.mjs','scripts/game-folder-discovery.mjs','scripts/v45-evaluation-smoke.mjs','scripts/v45-server-persistence-smoke.mjs','scripts/v45-self-contained-smoke.mjs','scripts/v44_1-ui-boot-smoke.mjs','scripts/v44_1-ui-runtime-smoke.mjs','scripts/v43-core-platform-smoke.mjs','scripts/v43-model-broker-score-smoke.mjs','games/odor/game.js','games/follow/game.js','games/sensorium/game.js','games/conditioning/game.js','games/competition/game.js','games/brain/game.js','games/neon-lines/flybox-adapter.mjs','games/neon-lines/lines-rules.mjs','games/classicube/flybox-adapter.js','games/trade/game.js','games/hexapod/app.js'];
for(const rel of syntax){const r=spawnSync(process.execPath,['--check',path.join(ROOT,rel)],{encoding:'utf8'});assert.equal(r.status,0,`${rel}: ${r.stderr}`)}ok('JavaScript syntax');

const active=await Promise.all(['core/controller.js','core/learner.js','core/storage.js','games/neon-lines/flybox-adapter.mjs','games/neon-lines/lines-rules.mjs','games/brain/game.js','games/surf/index.html','games/rubik/flybox-adapter.js','games/hexapod/app.js','games/trade/game.js','games/classicube/flybox-adapter.js','external-adapter.js','ui.js','index.html','scripts/server.mjs'].map(async rel=>[rel,await fsp.readFile(path.join(ROOT,rel),'utf8')]));
const text=active.map(([r,s])=>`\n/* ${r} */\n${s}`).join('\n');
assert.doesNotMatch(text,/new\s+CNSProxy|from\s+['"][^'"]*\/cns\.js|cnsWeightStart|cnsWeightFloor|policyWinner/,'active runtime contains legacy decision brain');
assert.doesNotMatch(text,/recommend\s*\(|rankMoves\s*\(/,'active runtime contains hidden move recommender');
assert.match(text,/flybrain-dqn-local\/1/);assert.match(text,/56\.0\.0-school-insight/);ok('single-brain boundary: FlyBrain only; no CNS/solver recommender');

const pySyntax=spawnSync('python3',['-B','-c',`from pathlib import Path; compile(Path('scripts/core_platform.py').read_text(),'scripts/core_platform.py','exec'); print('python syntax ok')`],{cwd:ROOT,encoding:'utf8'});assert.equal(pySyntax.status,0,pySyntax.stderr);ok('Core platform Python syntax');
const upstream=[
 {name:'AGO',cwd:path.join(ROOT,'vendor/core-platform/ago'),env:{PYTHONPATH:'.'},args:['-m','pytest','-q','-p','no:cacheprovider','tests']},
 {name:'EIE',cwd:path.join(ROOT,'vendor/core-platform/eie'),env:{PYTHONPATH:'src'},args:['-m','pytest','-q','-p','no:cacheprovider','tests']},
 {name:'CapaTrail',cwd:path.join(ROOT,'vendor/core-platform/capatrail'),env:{PYTHONPATH:'src'},args:['-m','pytest','-q','-p','no:cacheprovider','tests']},
];
for(const t of upstream){const r=spawnSync('python3',t.args,{cwd:t.cwd,encoding:'utf8',timeout:120000,env:{...process.env,...t.env,PYTHONDONTWRITEBYTECODE:'1',PYTEST_DISABLE_PLUGIN_AUTOLOAD:'1'}});assert.equal(r.status,0,`${t.name}: ${r.stderr||r.stdout}`);console.log(`✓ ${t.name}: ${r.stdout.trim().split('\n').at(-1)}`)}

const nodeTests=['scripts/v52-human-acceptance-smoke.mjs','scripts/v51-human-ui-smoke.mjs','scripts/v51_1-proof-boot-order-smoke.mjs','scripts/v51_1-proof-boot-order-smoke.mjs','scripts/v49-runtime-reward-proof-smoke.mjs','scripts/v49-learning-curve-smoke.mjs','scripts/v48-folder-autoadapt-smoke.mjs','scripts/v48-learning-proof-smoke.mjs','games/neon-lines/tests-native.mjs','scripts/v46-accelerated-flybrain-smoke.mjs','scripts/v46-owned-games-runtime-smoke.mjs','scripts/v45-evaluation-smoke.mjs','scripts/v45-server-persistence-smoke.mjs','scripts/v45-self-contained-smoke.mjs','scripts/v44_1-ui-boot-smoke.mjs','scripts/v44_1-ui-runtime-smoke.mjs','scripts/v43-core-platform-smoke.mjs','scripts/v43-model-broker-score-smoke.mjs'];
for(const rel of nodeTests){const r=spawnSync(process.execPath,[path.join(ROOT,rel)],{cwd:ROOT,encoding:'utf8',timeout:120000,env:{...process.env,PYTHONDONTWRITEBYTECODE:'1',PYTEST_DISABLE_PLUGIN_AUTOLOAD:'1'}});assert.equal(r.status,0,`${rel}:\n${r.stdout}\n${r.stderr}`);process.stdout.write(r.stdout)}
console.log('✓ HTTP/Core/contract gates are separate deterministic gates: npm run test:http-gates');
console.log('✓ Workbench suite is a separate deterministic gate: npm run test:workbench');

const pkg=JSON.parse(await fsp.readFile(path.join(ROOT,'package.json'),'utf8'));assert.equal(pkg.version,'56.0.0');assert.ok(!pkg.scripts['test:cns']);
const launcher=await fsp.readFile(path.resolve(ROOT,'../start.sh'),'utf8');assert.match(launcher,/ONE FlyBrain never loads MaleCNS/);assert.match(launcher,/classicube/);assert.match(launcher,/hexgl/);assert.doesNotMatch(launcher,/ln -s .*malecns/);ok('launcher never attaches legacy brain data');

for(const forbidden of ['.env','gateway-bearer-token'])assert.ok(!fs.existsSync(path.join(ROOT,forbidden)),`secret-like runtime file must not ship: ${forbidden}`);
for(const bad of ['__pycache__','.pytest_cache','.git','.venv']){const hits=[];const walk=d=>{for(const ent of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,ent.name);if(ent.isDirectory()){if(ent.name===bad)hits.push(p);else walk(p)}}};walk(ROOT);assert.equal(hits.length,0,`release must not ship ${bad}: ${hits}`)}
const runtimeFiles=[];const walkRuntime=d=>{if(!fs.existsSync(d))return;for(const ent of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,ent.name);if(ent.isDirectory())walkRuntime(p);else if(/\.(sqlite3|ndjson)$/.test(ent.name)||['flybrain.json','runtime.json','preflight.json','startup.log'].includes(ent.name))runtimeFiles.push(p)}};walkRuntime(path.join(ROOT,'data'));walkRuntime(path.join(ROOT,'logs'));assert.equal(runtimeFiles.length,0,`release must not ship runtime state: ${runtimeFiles}`);
console.log('RELEASE SMOKE OK · v52 STABILITY + HUMAN ACCEPTANCE + AUTO-GAME + PROVABLE LEARNING · ONE FlyBrain only · Core Agent Platform intact.');
