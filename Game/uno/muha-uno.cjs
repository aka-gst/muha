"use strict";
/* Муха играет в ACID UNO: каждый законный ход → каналы предсказанного после-состояния → Golova.vybrat.
   Чистый модуль: ничего не меняет в партии, возвращает действие того же вида, что AcidBot.decide.
   Каналы (≤41, см. KANALY): вид карты, сколько останется в руке, мало ли карт у следующего,
   сколько в руке карт нового цвета, остаётся ли дикая про запас, «пасую». */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.MuhaUno = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const VID = { skip: 1, reverse: 2, "+2": 3, wild: 4, "+4": 5 };
  const KANALY = 21;
  // 0..5 вид | 6..9 останется в руке 0,1-2,3-5,6+ | 10..11 у следующего ≤2 / больше
  // 12..15 карт нового цвета в руке 0,1,2,3+ | 16..17 дикая в запасе да/нет | 18 пас | 19..20 штраф на мне есть/нет
  function lvl(x, gr) { let i = 0; while (i < gr.length && x >= gr[i]) i++; return i; }
  function kanaly(state, seat, card, M, R) {
    const hand = state.seats[seat].hand, n = state.seats.length;
    const next = (seat + state.direction + n) % n;
    const after = hand.filter(c => c.id !== card.id);
    const color = card.color === "wild" ? R.bestColor(hand, hand.indexOf(card)) : card.color;
    const ch = [VID[card.value] || 0];
    ch.push(6 + lvl(after.length, [1, 3, 6]));
    ch.push(state.seats[next].hand.length <= 2 ? 10 : 11);
    ch.push(12 + Math.min(3, after.filter(c => c.color === color).length));
    ch.push(after.some(c => c.color === "wild") ? 16 : 17);
    ch.push(state.drawPenalty > 0 ? 19 : 20);
    return { ch, color };
  }
  function hod(golova, state, seat, M, R, B, roll) {
    const moves = M.legalMoves(state, seat);
    if (!moves.length) return B.decide(state, seat, roll); // тянуть/пасовать — выбора нет
    const var_ = moves.map(c => ({ card: c, ...kanaly(state, seat, c, M, R) }));
    const mozhnoPas = !!(state.series || state.drawn);
    const varianty = var_.map(v => v.ch);
    if (mozhnoPas) varianty.push([18, state.drawPenalty > 0 ? 19 : 20]);
    const i = golova.vybrat(varianty);
    if (i >= var_.length) return { type: "pass", seat };
    const v = var_[i];
    return { type: "play", seat, cardId: v.card.id, color: v.card.color === "wild" ? v.color : null };
  }
  return { KANALY, kanaly, hod };
});
