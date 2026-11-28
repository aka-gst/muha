import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=rel=>fsp.readFile(path.join(ROOT,rel),'utf8');
const [html,ui,css,tetris,flight,cond,comp,neon,trade,spider]=await Promise.all([
  read('index.html'),read('ui.js'),read('ui.css'),read('games/brain/index.html'),read('games/surf/index.html'),
  read('games/conditioning/index.html'),read('games/competition/index.html'),read('games/neon-lines/flybox-adapter.mjs'),
  read('games/trade/index.html'),read('games/hexapod/app.js')
]);
assert.match(html,/id="workspaceBrand">ЦЕНТР/);assert.match(html,/✣ МУХА/);assert.match(html,/ИГРАЕТ НАШ ONE FLYBRAIN · ГОТОВОЙ СТРАТЕГИИ НЕТ/);
assert.match(html,/id="proofBtn"[^>]*>ДОКАЖИ, ЧТО ТЫ НАУЧИЛАСЬ/);assert.match(html,/id="simpleOutcomes"/);assert.match(html,/id="simpleTraining"/);
assert.doesNotMatch(html,/id="reportBtn"/);assert.doesNotMatch(html,/id="brainDiagnosticsBtn"/);
assert.equal((html.match(/>ДИАГНОСТИКА<\/a>/g)||[]).length,1,'one visible diagnostics link');
assert.match(html,/class="stageFooter"[\s\S]*?НА ВЕСЬ ЭКРАН/);assert.doesNotMatch(html,/class="stageFooter"[\s\S]{0,500}(ОТЧЁТ|ДИАГНОСТИКА)/);
assert.match(ui,/const MODE_GUIDE=/);assert.match(ui,/startQuickProof/);assert.match(ui,/proofSummary/);assert.match(ui,/FROZEN ZERO/);assert.match(ui,/FROZEN LEARNED/);
assert.match(ui,/mm\.performance/);assert.doesNotMatch(ui,/setText\('#skill',mm\.skill/,'main must not expose evidence-weighted skill percent');
assert.match(ui,/const RESEARCH_IDS=/);assert.match(ui,/labModeSelect/);
assert.match(css,/brainProofChip/);assert.match(css,/simpleFlyPanel/);
assert.doesNotMatch(tetris,/AUTOPILOT OFF/);assert.match(tetris,/ONE FLYBRAIN/);assert.match(tetris,/canvas\{display:block;height:calc\(100vh - 20px\)/);
assert.match(flight,/ONE FLYBRAIN/);assert.match(flight,/x\.ellipse\(0,0,14,8/);assert.match(flight,/#75bfff/);
assert.match(cond,/Муха сама выясняет/);assert.doesNotMatch(cond,/заранее правильный ответ ей известен/i);
assert.match(comp,/Наша синяя Муха|СИНЯЯ = ONE FlyBrain/);assert.match(comp,/соперник/i);
assert.match(neon,/bridge\.reset\(\)/);assert.doesNotMatch(neon,/recommend\s*\(|rankMoves\s*\(/);
assert.match(trade,/PAPER MARKET/);assert.match(trade,/НЕНАСТОЯЩИЕ ДЕНЬГИ/);
assert.match(spider,/НАШ ПАУК/);
console.log('v50 UX TRUTH smoke: PASS');
