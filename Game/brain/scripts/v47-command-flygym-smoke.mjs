import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=rel=>fs.readFile(path.join(ROOT,rel),'utf8');
const [index,ui,server,adapter,odor,follow,sdk]=await Promise.all([
  read('index.html'),read('ui.js'),read('scripts/server.mjs'),read('external-adapter.js'),read('games/odor/game.js'),read('games/follow/game.js'),read('GAME_ADAPTER_SDK_v47.md')
]);
assert.match(index,/id="commandPipeline"/);assert.match(index,/1 · BRAIN/);assert.match(index,/2 · JEV/);assert.match(index,/3 · EXECUTOR/);assert.match(index,/4 · VERIFY/);assert.match(index,/5 · MEMORY/);
assert.match(ui,/id:'odor'/);assert.match(ui,/id:'follow'/);assert.match(ui,/ccApprovals/);assert.match(ui,/ccCapabilities/);
assert.match(server,/47\.0\.0-command-flygym/);assert.match(server,/['"]odor['"]/);assert.match(server,/['"]follow['"]/);
assert.match(adapter,/window\.FlyBoxBridge/);assert.match(adapter,/47\.0-game-adapter-sdk-v2/);assert.match(adapter,/visual-experimental/);
for(const [name,src,mode] of [['odor',odor,'odor'],['follow',follow,'follow']]){
  assert.match(src,new RegExp(`mode:'${mode}'`));
  for(const fn of ['observe','act','evaluate'])assert.match(src,new RegExp(`async ${fn}\\(`),`${name} missing ${fn}`);
  assert.match(src,/actions:\[/);assert.doesNotMatch(src,/recommend\s*\(|rankMoves\s*\(|autoplay|MaleCNS|policyWinner/i,`${name} contains hidden policy marker`);
}
assert.match(sdk,/Decision always|Решение всегда принимает ONE FlyBrain/i);
assert.match(sdk,/Generic visual fallback/);
console.log('V47 COMMAND + FLYGYM SMOKE OK');
