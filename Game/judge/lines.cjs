/* Судья «Неон Линий»: переигрывает партию по зерну и журналу ходов теми же правилами, что game.js
   (neon-lines, ветка muha-zerno: rollNext, freshBoard, spawnBalls, matches, removeMatches, explode,
   breakStones, undoMove, таяние волшебного шара). Счёт клиента не нужен — судья считает свой.
   Совпадение с игрой проверяется tests/judge-lines.test (партии, сыгранные в настоящей игре).
   Без import/export: тот же файл берут Node (require) и хуки PocketBase (require в goja). */
'use strict';
const SIZE = 9, NCOL = 7, WILD = 7, BOMB = 8, STONE = 9;
const WILD_RATE = .018, BOMB_RATE = .032, STONE_RATE = .05, FIRST_PITY = 8, LATER_PITY = 22;
const STAGE_AT = [0, 10, 22], UNDO_TOTAL = 5, UNDO_COST = 50;
function mulberry(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function newGame(seed) {
  const g = { rnd: mulberry(seed), board: null, nextColors: null, score: 0, lines: 0, turns: 0, wildLife: 0, wildBorn: 0,
    dryTurns: 0, specialsSeen: 0, undoLeft: UNDO_TOTAL, snapshot: null, gameOver: false };
  // restart(): сначала доска, потом очередь
  const b = empty();
  for (let i = 0; i < 5; i++) { let x, y; do { x = Math.floor(g.rnd() * SIZE); y = Math.floor(g.rnd() * SIZE); } while (b[y][x] !== null); b[y][x] = color(g); }
  g.board = b; g.nextColors = rollNext(g);
  return g;
}
const empty = () => Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
const color = g => Math.floor(g.rnd() * NCOL);
const stage = g => STAGE_AT.filter(t => g.lines >= t).length;
const ballsPerTurn = g => 2 + stage(g);
const countOf = (g, kind) => g.board.reduce((s, row) => s + row.filter(v => v === kind).length, 0);
function wildAt(g) { for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (g.board[y][x] === WILD) return [x, y]; return null; }
const wildLeft = g => g.wildLife ? g.wildLife - (g.turns - g.wildBorn) : 0;
function rollNext(g) {
  const queue = Array.from({ length: ballsPerTurn(g) }, () => color(g));
  const put = v => { queue[Math.floor(g.rnd() * queue.length)] = v; };
  g.dryTurns += 1;
  const roll = g.dryTurns >= (g.specialsSeen === 0 ? FIRST_PITY : LATER_PITY) ? 0 : g.rnd();
  let came = false;
  if (!wildAt(g) && roll < WILD_RATE) { put(WILD); came = true; }
  else if (countOf(g, BOMB) === 0 && roll < BOMB_RATE) { put(BOMB); came = true; }
  else if (stage(g) >= 2 && countOf(g, STONE) < 2 && roll < STONE_RATE) { put(STONE); came = true; }
  if (came) { g.dryTurns = 0; g.specialsSeen += 1; }
  return queue;
}
function findPath(board, from, to) {
  const key = (x, y) => x + ':' + y, queue = [from], seen = new Set([key(from[0], from[1])]);
  for (let i = 0; i < queue.length; i++) { const [x, y] = queue[i]; if (x === to[0] && y === to[1]) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE || seen.has(k) || board[ny][nx] !== null) continue; seen.add(k); queue.push([nx, ny]); } }
  return false;
}
function matches(board) {
  const out = new Set();
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    if (board[y][x] === null) continue;
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const run = []; let c = null;
      for (let cx = x, cy = y; ; cx += dx, cy += dy) {
        const v = board[cy] === undefined ? undefined : board[cy][cx];
        if (v === null || v === undefined) break;
        if (v === BOMB || v === STONE) break;
        if (v !== WILD) { if (c === null) c = v; else if (v !== c) break; }
        run.push(cx + ':' + cy);
      }
      if (run.length >= 5 && c !== null) run.forEach(k => out.add(k));
    }
  }
  return out;
}
function freeCells(board) { const out = []; board.forEach((row, y) => row.forEach((v, x) => { if (v === null) out.push([x, y]); })); return out; }
function breakStones(g, cleared) {
  for (const cell of cleared) { const [cx, cy] = cell.split(':').map(Number);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = cx + dx, y = cy + dy;
      if (g.board[y] !== undefined && g.board[y][x] === STONE) g.board[y][x] = null; } }
}
function removeMatches(g, found) {
  if (!found.size) return false;
  const usedWild = [...found].some(k => { const [x, y] = k.split(':').map(Number); return g.board[y][x] === WILD; });
  found.forEach(k => { const [x, y] = k.split(':').map(Number); g.board[y][x] = null; });
  if (usedWild) g.wildLife = 0;
  breakStones(g, found);
  const was = stage(g); g.lines += 1; const now = stage(g);
  g.score += 50 + (found.size - 5) * 40 + (usedWild ? 100 : 0);
  if (now > was) while (g.nextColors.length < ballsPerTurn(g)) g.nextColors.push(color(g));
  return true;
}
function explode(g, x, y) {
  const hit = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy;
    const v = g.board[ny] === undefined ? undefined : g.board[ny][nx]; if (v !== null && v !== undefined) hit.push([nx, ny]); }
  hit.forEach(([cx, cy]) => { g.board[cy][cx] = null; });
  g.score += hit.length * 5;
}
function spawnBalls(g) {
  const free = freeCells(g.board);
  for (const c of g.nextColors) { if (!free.length) break; const i = Math.floor(g.rnd() * free.length), [x, y] = free.splice(i, 1)[0];
    g.board[y][x] = c; if (c === WILD) { g.wildLife = 5 + Math.floor(g.rnd() * 5); g.wildBorn = g.turns; } }
  g.nextColors = rollNext(g);
  removeMatches(g, matches(g.board));
}
/* Один ход. Возвращает null или причину отказа (ход, которого настоящая игра не сделала бы). */
function move(g, fx, fy, tx, ty) {
  if (g.gameOver) return 'партия уже окончена';
  const ok = n => Number.isInteger(n) && n >= 0 && n < SIZE;
  if (![fx, fy, tx, ty].every(ok)) return 'клетка вне поля';
  const c = g.board[fy][fx];
  if (c === null) return 'в клетке нет шара';
  if (c === STONE) return 'камень не двигается';
  if (g.board[ty][tx] !== null) return 'клетка занята';
  if (!findPath(g.board, [fx, fy], [tx, ty])) return 'нет пути';
  g.snapshot = { board: g.board.map(r => r.slice()), score: g.score, nextColors: g.nextColors.slice(), wildLife: g.wildLife, wildBorn: g.wildBorn, lines: g.lines, turns: g.turns };
  g.board[fy][fx] = null; g.board[ty][tx] = c;
  let cleared;
  if (c === BOMB) { explode(g, tx, ty); cleared = true; } else cleared = removeMatches(g, matches(g.board));
  if (!cleared) spawnBalls(g);
  g.turns += 1;
  const w = wildAt(g);
  if (w && wildLeft(g) <= 0) { g.board[w[1]][w[0]] = null; g.wildLife = 0; } else if (!w) g.wildLife = 0;
  if (freeCells(g.board).length === 0) g.gameOver = true;
  return null;
}
function undo(g) {
  if (g.gameOver || !g.snapshot || g.undoLeft <= 0) return 'откат невозможен';
  const s = g.snapshot;
  g.board = s.board.map(r => r.slice()); g.nextColors = s.nextColors.slice();
  g.wildLife = s.wildLife; g.wildBorn = s.wildBorn; g.lines = s.lines; g.turns = s.turns;
  g.score = Math.max(0, s.score - UNDO_COST); g.snapshot = null; g.undoLeft -= 1;
  return null;
}
/* Партия целиком: зерно + журнал [[x1,y1,x2,y2] | ['u']] → {ok, score, moves, reason}. */
function judge(seed, log, maxMoves) {
  if (!Array.isArray(log) || log.length > (maxMoves || 200)) return { ok: false, score: 0, moves: 0, reason: 'журнал не тот' };
  const g = newGame(seed);
  for (let i = 0; i < log.length; i++) {
    const m = log[i];
    const why = Array.isArray(m) && m.length === 1 && m[0] === 'u' ? undo(g) : Array.isArray(m) && m.length === 4 ? move(g, m[0], m[1], m[2], m[3]) : 'запись хода не та';
    if (why) return { ok: false, score: g.score, moves: i, reason: `ход ${i + 1}: ${why}` };
  }
  return { ok: true, score: g.score, moves: log.length, board: g.board, gameOver: g.gameOver };
}
/* Вид для мозга мухи — те же поля, что linesView в muha/duel.mjs. */
function snapshot(g) { return { ready: true, board: g.board, nextColors: g.nextColors, score: g.score, turns: g.turns, lines: g.lines, started: true, gameOver: g.gameOver, locked: false,
  free: g.board.flat().filter(v => v === null).length, wildLife: g.wildLife, wildBorn: g.wildBorn, wildLeft: g.wildLife ? g.wildLife - (g.turns - g.wildBorn) : 0 }; }
module.exports = { judge, newGame, move, undo, snapshot, mulberry, matches, findPath, SIZE };
