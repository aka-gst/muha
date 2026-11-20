import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=rel=>fsp.readFile(path.join(ROOT,rel),'utf8');
const [html,ui,css,tetris,odor,follow,sensorium,cond,comp,trade]=await Promise.all([
  read('index.html'),read('ui.js'),read('ui.css'),read('games/brain/index.html'),read('games/odor/index.html'),read('games/follow/index.html'),read('games/sensorium/index.html'),read('games/conditioning/index.html'),read('games/competition/index.html'),read('games/trade/index.html')
]);
assert.match(html,/◆ ЗАДАЧИ/);assert.match(html,/✣ МУХА/);assert.match(html,/ИГРАЕТ НАШ ONE FLYBRAIN · ГОТОВОЙ СТРАТЕГИИ НЕТ/);
assert.match(html,/ДОКАЖИ, ЧТО ТЫ НАУЧИЛАСЬ/ /* v56: кнопка переименована в ветке Insight (v55) */);assert.match(html,/ПОКАЗАТЬ ТЕХНИКУ/);assert.match(html,/ПОПЫТОК/);assert.match(html,/МОЗГ МЕНЯЕТСЯ/);
assert.match(html,/class="panel externalPanel techFlyPanel"/);assert.equal((html.match(/>ДИАГНОСТИКА<\/a>/g)||[]).length,1);
assert.match(ui,/Number\(opts\?\.target\)\|\|50/ /* v56: по умолчанию 50+50 frozen (решение v55), школа задаёт свой target */);assert.match(ui,/ДА · \$\{updates\}/);assert.match(ui,/МОЗГ УЧИТСЯ · НАВЫК ЕЩЁ НЕ ПРОВЕРЕН/);assert.match(ui,/v=56\.0\.0/);
assert.match(css,/v51 HUMAN UI/);assert.match(css,/flybox-mode:not\(\.flybox-advanced\) \.externalPanel/);
assert.match(tetris,/height:calc\(100vh - 20px\)/);assert.match(tetris,/max-height:720px/);
assert.match(odor,/ЗАПАХ · НАЙДИ ЕДУ/);assert.match(follow,/СЛЕДУЙ ЗА МУХОЙ/);assert.match(sensorium,/СЕНСОРИУМ · НАЙДИ ЕДУ/);assert.match(cond,/Муха сама выясняет/);assert.match(comp,/КТО ПЕРВЫЙ К ЕДЕ/);
assert.match(trade,/PAPER MARKET/);assert.match(trade,/НЕНАСТОЯЩИЕ ДЕНЬГИ/);
console.log('v51 HUMAN UI smoke: PASS');
