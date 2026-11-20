// Поединок «ты против мухи»: минута, ход за ходом (решение Сергея 03.10).
// Обе партии стартуют с одной и той же доски и одного и того же зерна случая.
// «С начала» — свежая доска. «С середины» — те же правила, но сначала MID_TURNS случайных
// законных ходов с отдельного генератора (одинаковых для обеих партий), потом счёт обнуляется:
// за минуту считаются только свои очки.
import {NeonGame,prng} from './neon-sim.mjs';
import {legalMoves} from '../flybrain/lines-rules.mjs';
import {observe,getActions,policy,mode} from './neon-env.mjs';
import {TetGame} from './tet-sim.mjs';

export const MID_TURNS=12;
export const TET_MID_PIECES=10;
export function fightStart(seed,from='begin',game='lines'){
  // Тетколор: «середина» — 10 троек, брошенных в случайные столбцы с отдельного генератора, счёт обнулён.
  if(game==='tetcolor'){const make=()=>{const g=new TetGame(seed);if(from==='middle'){const r=prng((seed^0x27d4eb2d)>>>0);for(let t=0;t<TET_MID_PIECES&&!g.gameOver;t++){const xs=g.reachable(g.piece);g.place(xs[Math.floor(r()*xs.length)],Math.floor(r()*3))}g.score=0;g.cleared=0}return g};return {player:make(),fly:make()}}
  const make=()=>{
    const g=new NeonGame(seed);
    if(from==='middle'){const r=prng((seed^0x5bd1e995)>>>0);for(let t=0;t<MID_TURNS&&!g.gameOver;t++){const lm=legalMoves(g.board);if(!lm.length)break;const m=lm[Math.floor(r()*lm.length)];g.move(m.from,m.to)}g.score=0}
    return g;
  };
  return {player:make(),fly:make()};
}
// Ход мухи в поединке: лучший по её сети, без исследования и без обучения (как «после» в замере).
export function flyMove(learner,game,sensors='v2'){
  const obs=observe(game);if(obs.terminal)return null;
  const acts=getActions(obs,sensors);if(!acts.length)return null;
  const ch=learner.choose(mode,obs.features,obs.context,acts,{...policy,policyVariant:'learned',frozenEvaluation:true});
  const a=ch.selectedAction;game.move(a.payload.from,a.payload.to);
  return {from:a.payload.from,to:a.payload.to,stateVector:ch.stateVector,actionVector:ch.actionVector};
}
export function playerCanMove(game){return !game.gameOver&&legalMoves(game.board).length>0}
