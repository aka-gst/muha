import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const classicubeJs=path.join(ROOT,'games/classicube/ClassiCube.js');
const defaultZip=path.join(ROOT,'static/default.zip');
assert.ok(fs.existsSync(classicubeJs),'ClassiCube.js must be bundled');
assert.ok(fs.statSync(classicubeJs).size>3_000_000,'ClassiCube runtime looks incomplete');
assert.ok(fs.existsSync(defaultZip)&&fs.statSync(defaultZip).size>10_000,'ClassiCube default.zip must be bundled');
const [adapter,index,ui,server,launcher,skills,telemetry]=await Promise.all([
 'games/classicube/flybox-adapter.js','games/classicube/index.html','ui.js','scripts/server.mjs','../start.sh','core/skills.js','core/game-telemetry.js'
].map(x=>fsp.readFile(path.resolve(ROOT,x),'utf8')));
assert.match(adapter,/mode:'classicube'/);assert.match(adapter,/central-flybrain/);assert.match(adapter,/nativePlayer/);assert.match(adapter,/move<\.025/);
assert.doesNotMatch(adapter,/MaleCNS|CNSProxy|recommend\s*\(|rankMoves|policyWinner/);
assert.match(index,/src="ClassiCube\.js"/);assert.match(index,/src="flybox-adapter\.js"/);assert.match(index,/game-telemetry\.js\?v=46\.0\.0/);
assert.doesNotMatch(index,/<script[^>]+src="https?:\/\//i,'ClassiCube page must not load remote scripts');
assert.match(ui,/id:'classicube'/);assert.doesNotMatch(ui,/id:'hexgl'/);
assert.match(server,/CANONICAL_MODES=\[[^\]]*'classicube'/);assert.doesNotMatch(server,/CANONICAL_MODES=\[[^\]]*'hexgl'/);
assert.doesNotMatch(skills,/['"]hexgl['"]/);assert.doesNotMatch(telemetry,/mode==='hexgl'/);
assert.match(launcher,/for owned in neon-lines brain surf rubik hexapod classicube trade/);assert.match(launcher,/\[\[ "\$basename" == "hexgl" \]\] && continue/);
assert.match(launcher,/rm -rf "\$BRAIN\/games\/hexgl"/);
console.log('V46 SELF-CONTAINED PASS · Minecraft bundled · ONE FlyBrain adapter only · HexGL retired');
