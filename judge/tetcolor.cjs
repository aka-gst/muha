/* Судья «Тетколора»: переигрывает партию по зерну и журналу «где легла тройка n» теми же правилами,
   что app/page.tsx (tetcolor-columns, ветка muha-zerno: newPiece(n) от зерна, canPlace, findMatches,
   collapse, каскад size²·2^(k−1), конец партии). Проверяет, что тройка n — та самая (тот же набор цветов,
   с точностью до поворота ⟳), что до места можно дойти ◀ ▶ ▼ от появления и что дальше вниз ей некуда.
   Совпадение с игрой проверяет tests/judge-tetcolor.test. Без import/export — для Node и для goja. */
'use strict';
const WIDTH = 7, HEIGHT = 16, NCOL = 5;
function pieceRandom(seed, n) { let a = ((seed >>> 0) + Math.imul(n + 1, 0x9E3779B1)) | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function newPiece(seed, n) {
  const r = pieceRandom(seed, n), horizontal = r() < .1;
  return { x: horizontal ? Math.floor((WIDTH - 3) / 2) : Math.floor(WIDTH / 2), y: horizontal ? -1 : -3, colors: [0, 1, 2].map(() => Math.floor(r() * NCOL)), horizontal, n };
}
const emptyBoard = () => Array.from({ length: HEIGHT }, () => Array(WIDTH).fill(null));
function canPlace(board, p, x, y) {
  return p.colors.every((_, i) => { const col = x + (p.horizontal ? i : 0), row = y + (p.horizontal ? 0 : i);
    return col >= 0 && col < WIDTH && row < HEIGHT && (row < 0 || board[row][col] === null); });
}
function collapse(board) {
  const next = emptyBoard();
  for (let x = 0; x < WIDTH; x++) { let w = HEIGHT - 1; for (let y = HEIGHT - 1; y >= 0; y--) if (board[y][x] !== null) next[w--][x] = board[y][x]; }
  return next;
}
function findMatches(board) {
  const m = new Set();
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    const c = board[y][x]; if (c === null) continue;
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const px = x - dx, py = y - dy;
      if (px >= 0 && px < WIDTH && py >= 0 && py < HEIGHT && board[py][px] === c) continue;
      const run = [];
      for (let cx = x, cy = y; cx >= 0 && cx < WIDTH && cy >= 0 && cy < HEIGHT && board[cy][cx] === c; cx += dx, cy += dy) run.push(cx + ':' + cy);
      if (run.length >= 3) run.forEach(k => m.add(k));
    }
  }
  return m;
}
/* Куда тройка может дойти от появления: ◀ ▶ на любой высоте и ▼ (так ходят клавиши и тяготение). */
function reachable(board, p) {
  const key = (x, y) => x + ':' + y, seen = new Set([key(p.x, p.y)]), queue = [[p.x, p.y]];
  for (let i = 0; i < queue.length; i++) { const [x, y] = queue[i];
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1]]) { const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (!seen.has(k) && canPlace(board, p, nx, ny)) { seen.add(k); queue.push([nx, ny]); } } }
  return seen;
}
const isRotation = (a, b) => [0, 1, 2].some(k => a.every((c, i) => c === b[(i + k) % 3]));
/* Одна тройка: зерно, доска, запись [n,x,y,лёжа,c1,c2,c3] → {board, points} или причина отказа. */
function place(seed, board, n, entry) {
  const p = newPiece(seed, n);
  if (!Array.isArray(entry) || entry.length !== 7 || entry[0] !== n) return { why: `тройка ${n + 1}: запись не та` };
  const [, x, y, h, c1, c2, c3] = entry, colors = [c1, c2, c3];
  if ((h === 1) !== p.horizontal) return { why: `тройка ${n + 1}: не та ориентация` };
  if (!isRotation(colors, p.colors)) return { why: `тройка ${n + 1}: не те цвета` };
  if (!Number.isInteger(x) || !Number.isInteger(y) || y < 0) return { why: `тройка ${n + 1}: место не то` };
  const q = { ...p, colors };
  if (!canPlace(board, q, x, y) || canPlace(board, q, x, y + 1)) return { why: `тройка ${n + 1}: так не лежит` };
  if (!reachable(board, p).has(x + ':' + y)) return { why: `тройка ${n + 1}: туда не дойти` };
  let b = board.map(r => r.slice());
  colors.forEach((c, i) => { b[y + (q.horizontal ? 0 : i)][x + (q.horizontal ? i : 0)] = c; });
  let points = 0;
  for (let k = 1; ; k++) { const m = findMatches(b); if (!m.size) break;
    b = collapse(b.map((row, yy) => row.map((c, xx) => m.has(xx + ':' + yy) ? null : c)));
    points += m.size * m.size * 2 ** (k - 1); }
  return { board: b, points };
}
/* Партия целиком: зерно + журнал → {ok, score, moves, gameOver, reason}. */
function judge(seed, log, maxMoves) {
  if (!Array.isArray(log) || log.length > (maxMoves || 400)) return { ok: false, score: 0, moves: 0, reason: 'журнал не тот' };
  let board = emptyBoard(), score = 0, over = false;
  for (let n = 0; n < log.length; n++) {
    if (over) return { ok: false, score, moves: n, reason: `тройка ${n + 1}: партия уже окончена` };
    const r = place(seed, board, n, log[n]);
    if (r.why) return { ok: false, score, moves: n, reason: r.why };
    board = r.board; score += r.points;
    const next = newPiece(seed, n + 1);
    if (!canPlace(board, next, next.x, next.y)) over = true;
  }
  return { ok: true, score, moves: log.length, gameOver: over, board };
}
module.exports = { judge, newPiece, place, canPlace, findMatches, collapse, emptyBoard, reachable, WIDTH, HEIGHT };
