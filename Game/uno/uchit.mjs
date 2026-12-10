// Растим муху в ACID UNO на mozg-muhi v1.1 (рецепт README модуля): место 0 — муха, 1–3 — боты игры.
// Награда за каждый выбор: 0,05 × (карт в руке на прошлом выборе − сейчас) + исход партии (+1 победа / −1/3).
// Мера — доля побед места 0 на 2000 отдельных раскладах (честная доля 25 %), замер без учёбы и eps.
// Контроли: случайный (eps:1), наивная (v1.1 = случайный), delta (обученную перемешать один раз), бот игры.
// Запуск: UNO=<acid-uno/Game/src> ZYORNA=5 node Game/uno/uchit.mjs [учебных партий] [проверочных]
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const UNO = process.env.UNO || `${process.env.HOME}/dev/_games/acid-uno/Game/src`;
const R = require(`${UNO}/rules.js`), M = require(`${UNO}/match.js`), B = require(`${UNO}/bot.js`);
const Mz = require(`${process.env.HOME}/dev/_games/_obshchee/mozg-muhi/src/mozg-muhi.js`);
if (Mz.versiya !== "1.1.0") throw new Error(`нужен mozg-muhi 1.1.0, а не ${Mz.versiya}`);
const MU = require("./muha-uno.cjs");
const UCH = +(process.argv[2] || 4000), PROV = +(process.argv[3] || 2000), ZYORNA = +(process.env.ZYORNA || 5), LR = +(process.env.LR || .01);
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function partiya(golova, seed, uchit) {
  const roll = rng(seed * 7919 + 13);
  let s = M.create({ seats: 4, humans: 1, seed }), g = 0, ruka = null;
  while (!s.over && g++ < 8000) {
    const seat = s.activeSeat;
    let act;
    if (seat === 0 && golova) {
      const n = s.seats[0].hand.length;
      if (uchit && ruka !== null && M.legalMoves(s, 0).length) golova.nagrada(.05 * (ruka - n), false);
      act = MU.hod(golova, s, 0, M, R, B, roll);
      if (M.legalMoves(s, 0).length) ruka = n;
    } else act = B.decide(s, seat, roll);
    const r = M.apply(s, act);
    if (r.error) { const r2 = M.apply(s, B.decide(s, seat, roll)); if (r2.error) break; s = r2.state; continue; }
    s = r.state;
  }
  if (golova) golova.nagrada(uchit ? (s.winner === 0 ? 1 : -1 / 3) : 0, true);
  return s.winner === 0;
}
const zamer = golova => { let w = 0; for (let i = 0; i < PROV; i++) w += partiya(golova, 1e6 + i, false); return 100 * w / PROV; };
const sk = Mz.skhema(), t0 = Date.now(), K = MU.KANALY;
const rez = { uchebnyh: UCH, proverochnyh: PROV, lr: LR, zyorna: [] };
for (let z = 1; z <= ZYORNA; z++) {
  const muha = new Mz.Golova(sk, { kanaly: K, zerno: z, lr: LR, eps: .08 });
  for (let i = 1; i <= UCH; i++) partiya(muha, z * 100000 + i, true);
  const ves = muha.sokhranit();
  const obuch = new Mz.Golova(sk, { kanaly: K, zerno: z, uchitsya: false, eps: 0 }); obuch.zagruzit(ves);
  const delta = new Mz.Golova(sk, { kanaly: K, zerno: z, uchitsya: false, eps: 0 }); delta.zagruzit(ves); delta.peremeshat(z + 7);
  const naiv = new Mz.Golova(sk, { kanaly: K, zerno: z, uchitsya: false, eps: 0 });
  const sluch = new Mz.Golova(sk, { kanaly: K, zerno: z, uchitsya: false, eps: 1 });
  const r = { zerno: z, obuchennaya: zamer(obuch), naivnaya: zamer(naiv), delta: zamer(delta), sluchaynyy: zamer(sluch) };
  rez.zyorna.push(r); console.error(JSON.stringify(r));
  if (z === 1 && process.env.SOHRANIT) fs.writeFileSync(process.env.SOHRANIT, JSON.stringify({ mozg: Mz.versiya, kanaly: K, partiy: UCH, lr: LR, ves }));
}
rez.bot = zamer(null); // golova=null: место 0 ходит ботом игры
const sr = k => { const v = rez.zyorna.map(r => r[k]), m = v.reduce((a, b) => a + b) / v.length, sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); return `${m.toFixed(1)}±${sd.toFixed(1)}`; };
rez.itog = { obuchennaya: sr("obuchennaya"), naivnaya: sr("naivnaya"), delta: sr("delta"), sluchaynyy: sr("sluchaynyy"), bot: rez.bot.toFixed(1) };
rez.sek = Math.round((Date.now() - t0) / 1000);
console.log(JSON.stringify(rez.itog), "сек", rez.sek);
