import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {pickSchoolGame,PROVED_DELTA} from '../core/school.js';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=rel=>fsp.readFile(path.join(ROOT,rel),'utf8');
const M=[{id:'odor'},{id:'follow'},{id:'brain'}];
// never-studied first, in menu order
assert.equal(pickSchoolGame(M,{games:{}}).id,'odor');
assert.equal(pickSchoolGame(M,{games:{odor:{lessons:1,fails:0,proofs:[{delta:10}]}}}).id,'follow');
// a game not yet better than random comes before a learned one
const d={games:{odor:{lessons:1,proofs:[{delta:10}]},follow:{lessons:1,proofs:[{delta:0}]},brain:{lessons:1,proofs:[{delta:PROVED_DELTA+5}]}}};
assert.equal(pickSchoolGame(M,d).id,'follow');
// the same game is not repeated back to back when there is a tie
assert.equal(pickSchoolGame([{id:'a'},{id:'b'}],{games:{a:{lessons:1,proofs:[{delta:0}]},b:{lessons:1,proofs:[{delta:0}]}}},'a').id,'b');
// a game that never answers is skipped; if every game is broken there is nothing to study
assert.equal(pickSchoolGame(M,{games:{odor:{fails:2,proofs:[]}}}).id,'follow');
assert.equal(pickSchoolGame([{id:'x'}],{games:{x:{fails:2,proofs:[]}}}),null);
// the school uses the same frozen ZERO ↔ LEARNED check, no solver, honest skips
const [ui,html]=await Promise.all([read('ui.js'),read('index.html')]);
assert.match(html,/id="schoolBtn"/);assert.match(html,/id="schoolDiary"/);
assert.match(ui,/startQuickProof\(\{target:PROOF_TARGET\}\)/);
assert.match(ui,/schoolFail\(m,'игра не отвечает'\)/);
assert.match(ui,/typeof school==='undefined'/,'addLog runs during boot before the school exists');
assert.match(ui,/LESSON_TRAIN\*Math\.min\(4,2\*\*miss\)/,'unlearned games get longer lessons');
assert.match(ui,/setTrainingBoost\(school\.boostBefore/,'the user boost is restored when the school stops');
assert.doesNotMatch(ui,/school[^\n]{0,80}(recommendMove|autoplay|solver)/i);
console.log('V53 FLY SCHOOL SMOKE OK · order, skips, honest proof');
