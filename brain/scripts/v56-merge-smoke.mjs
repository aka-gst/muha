// v56: две ветки (v53 Школа, v55 Insight) слиты в одну. Сторожит ручные места слияния —
// поломка select() 05.10 показала, что ни один прежний смоук их не ловит (свод, п.6).
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const ROOT=path.resolve(new URL('..',import.meta.url).pathname);
const r=p=>fs.readFile(path.join(ROOT,p),'utf8');
const ui=await r('ui.js'),html=await r('index.html'),css=await r('ui.css'),ctl=await r('core/controller.js'),learner=await r('core/learner.js');
assert.match(ui,/async function select\(m,\{internal=false\}=\{\}\)\{if\(!internal&&typeof school!=='undefined'&&school\?\.on\)stopSchool\(/,'select(): ручной выбор игры ставит школу на паузу (v53)');
assert.match(ui,/ДОКАЖИ, ЧТО ТЫ НАУЧИЛАСЬ/,'select(): подсказка про кнопку v55');
assert.match(ui,/target=Math\.max\(6,Math\.min\(60,Number\(opts\?\.target\)\|\|50\)\)/,'startQuickProof(): школа задаёт target, иначе 50+50 (v55)');
assert.match(ui,/startQuickProof\(\{target:PROOF_TARGET\}\)/,'школа зовёт быструю проверку со своим target');
assert.match(ui,/pushEvolution\(mode,'proof-complete'/,'advanceProof(): хроника v55');
assert.match(html,/id="schoolPanel"|class="[^"]*schoolPanel/,'index.html: панель Школы');
assert.match(html,/twinLearningPanel/,'index.html: панель Twin (v55)');
assert.match(css,/v53 ШКОЛА МУХИ/,'ui.css: стили Школы');assert.match(css,/Studio Insight Layer/,'ui.css: стили Insight');
assert.ok(/school/.test(ctl)&&/companion/.test(ctl),'controller.js: и школа, и AI Аналитик');
assert.match(learner,/^const BUILD='56\.0\.0-school-insight';$/m,'learner BUILD v56');
for(const f of ['ui.js','index.html','ui.css','core/controller.js'])assert.ok(!/^(<<<<<<<|=======|>>>>>>>) /m.test(await r(f)),`${f}: нет маркеров конфликта`);
console.log('V56 MERGE SMOKE OK · school v53 + insight v55 в одном ui.js/index.html/css/controller');
