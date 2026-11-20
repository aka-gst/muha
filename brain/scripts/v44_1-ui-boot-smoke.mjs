import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const [ui,html]=await Promise.all([fs.readFile(path.join(ROOT,'ui.js'),'utf8'),fs.readFile(path.join(ROOT,'index.html'),'utf8')]);
assert.match(ui,/const setText=/,'safe DOM text setter must exist');
assert.match(ui,/setText\('#outcomes'/,'missing outcomes element must use safe setter');
assert.doesNotMatch(ui,/\$\('#outcomes'\)\.textContent/,'outcomes must never be dereferenced directly');
assert.match(html,/ui\.js\?v=56\.0\.0/,'ui cache-buster must be v53');
assert.doesNotMatch(html,/\?v=43\.0\.0/,'no stale v43 cache-buster in main page');
// Every direct DOM dereference in updateMetrics must refer to an id that still exists.
const body=ui.slice(ui.indexOf('function updateMetrics(x){'),ui.indexOf('\nfunction eventLabel'));
for(const m of body.matchAll(/\$\('#([^']+)'\)\.(textContent|innerHTML|style|className)/g)){
  assert.match(html,new RegExp(`id=[\"']${m[1]}[\"']`),`direct metric DOM id #${m[1]} must exist`);
}
console.log('v51 UI boot regression: PASS');
