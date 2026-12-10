// Растим муху в ACID UNO: место 0 — муха, места 1–3 — обычные боты игры. Мера — доля побед места 0 на
// отдельных проверочных раскладах (честная доля при 4 местах = 25 %). Контроль: наивная (не учится) и
// перемешанная обученная (веса перетасованы). Запуск: node Game/uno/uchit.mjs [учебных] [проверочных]
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const UNO = process.env.UNO || `${process.env.HOME}/dev/_games/acid-uno/Game/src`;
const R = require(`${UNO}/rules.js`), M = require(`${UNO}/match.js`), B = require(`${UNO}/bot.js`);
const Mz = require(`${process.env.HOME}/dev/_games/_obshchee/mozg-muhi/src/mozg-muhi.js`);
const MU = require("./muha-uno.cjs");
const UCH = +(process.argv[2] || 3000), PROV = +(process.argv[3] || 1500);
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function partiya(golova, seed, uchit) {
  const roll = rng(seed * 7919 + 13);
  let s = M.create({ seats: 4, humans: 1, seed }), g = 0;
  while (!s.over && g++ < 8000) {
    const seat = s.activeSeat;
    const act = seat === 0 ? MU.hod(golova, s, 0, M, R, B, roll) : B.decide(s, seat, roll);
    const r = M.apply(s, act); if (r.error) { if (seat === 0) { const b = B.decide(s, 0, roll); const r2 = M.apply(s, b); if (r2.error) break; s = r2.state; continue; } break; }
    s = r.state;
  }
  if (uchit) golova.nagrada(s.winner === 0 ? 1 : -1 / 3, true); else golova.nagrada(0, true);
  return s.winner === 0;
}
function proverka(golova, ot) { const u = golova.uchitsya; golova.uchitsya = false; golova.eps = 0; let w = 0; for (let i = 0; i < PROV; i++) w += partiya(golova, 1e6 + ot + i, false); golova.uchitsya = u; return +(100 * w / PROV).toFixed(1); }
const sk = Mz.skhema(), t0 = Date.now();
const muha = new Mz.Golova(sk, { kanaly: MU.KANALY, zerno: 1, lr: +(process.env.LR || .05) });
const naiv = new Mz.Golova(sk, { kanaly: MU.KANALY, zerno: 1, uchitsya: false });
const sluch = { vybrat: v => Math.floor(Math.random() * v.length), nagrada() {}, uchitsya: false }; // случайный: eps в Golova работает только у учащейся
const out = { uchebnyh: UCH, proverochnyh: PROV, rost: [] };
out.rost.push({ partiy: 0, pobed: proverka(muha, 0) });
for (let i = 1; i <= UCH; i++) { muha.eps = .08; partiya(muha, i, true); if (i % Math.ceil(UCH / 4) === 0) out.rost.push({ partiy: i, pobed: proverka(muha, 0) }); }
out.naivnaya = proverka(naiv, 0);
out.sluchaynaya = proverka(sluch, 0);
const ves = muha.sokhranit();
const per = new Mz.Golova(sk, { kanaly: MU.KANALY, zerno: 1, uchitsya: false }); per.zagruzit(ves); per.peremeshat(7);
out.peremeshannaya = proverka(per, 0);
out.sek = Math.round((Date.now() - t0) / 1000);
if (process.env.SOHRANIT) fs.writeFileSync(process.env.SOHRANIT, JSON.stringify({ kanaly: MU.KANALY, partiy: UCH, ves }));
console.log(JSON.stringify(out));
