// Замер «до → после» тем же способом, каким Project Brain меряет обучение:
// Evaluation Arena (Game/releases/v52/Game/brain/scripts/evaluation-arena.mjs).
// Там обучение доказывают только замороженные партии: ZERO — случайные законные
// ходы, LEARNED — лучший ход по сети без исследования и без дообучения; TRAIN
// доказательством не считается. Порог там — 50 партий на политику; здесь тоже 50.
// Чего здесь нет из арены: повтора после перезапуска сервера — сервера нет,
// всё идёт в одном браузере за одну минуту. Это называется вслух на странице.
import {Learner,blankState} from '../flybrain/learner.js';
import {NeonGame} from './neon-sim.mjs';
import {playEpisode} from './neon-env.mjs';
import * as tet from './tet-env.mjs';
import {PROVED_DELTA} from '../flybrain/school.js';
import {outcomeValue,avg as mean} from './proof-v53.mjs';

export const EVAL_SEEDS=Array.from({length:50},(_,i)=>1000+i);
export const TRAIN_SEED0=500000;
// Ускоритель повтора опыта ×12 — штатная настройка Project Brain v52 (Controller.setTrainingBoost:
// 1/4/12/32, «переигрывает только настоящие переходы, исходов не выдумывает»). С ×1 на коротком
// обучении (медленный телефон, 40–70 партий) муха то учится, то нет: худший из 6 прогонов 11–17 очков;
// с ×12 худший 250–309 (trash/eff.mjs, 02.10.2026). На 30 с разницы нет.
export const BOOST=12;

// как в арене ↓
const avg=(rows,key)=>rows.length?rows.reduce((s,r)=>s+(Number(r[key])||0),0)/rows.length:0;
const median=(rows,key)=>{if(!rows.length)return 0;const a=rows.map(r=>Number(r[key])||0).sort((x,y)=>x-y),m=Math.floor(a.length/2);return a.length%2?a[m]:(a[m-1]+a[m])/2};
const round=(n,d=2)=>Number(Number(n||0).toFixed(d));
// как в арене ↑
export function summarize(rows){return {games:rows.length,meanScore:round(avg(rows,'score')),medianScore:round(median(rows,'score')),bestScore:rows.length?Math.max(...rows.map(r=>Number(r.score)||0)):0,meanLines:round(avg(rows,'lines')),medianLines:round(median(rows,'lines')),meanTurns:round(avg(rows,'turns')),invalidMoves:rows.reduce((s,r)=>s+(Number(r.invalidMoves)||0),0),invalidPerGame:round(rows.length?rows.reduce((s,r)=>s+(Number(r.invalidMoves)||0),0)/rows.length:0,3)}}
// Критерии арены: среднее и медиана выше, линий не меньше, незаконных не больше.
export function arenaCriteria(zero,learned){return {meanScoreHigher:learned.meanScore>zero.meanScore,medianScoreHigher:learned.medianScore>zero.medianScore,meanLinesNotLower:learned.meanLines>=zero.meanLines,invalidMovesNotWorse:learned.invalidPerGame<=zero.invalidPerGame}}

// Сеть заводится сразу на 180 кандидатов (столько адаптер v52 отдаёт максимум): начальные веса
// зависят от этого числа (initNetwork в learner.js), и так они одинаковы в любом потоке и в Node,
// с какой бы доски муха ни начала.
export const MODE='neon-lines';
// Игры, в которые муха умеет играть: режим мозга, сколько максимум вариантов хода, как завести партию, как сыграть.
// Тетколор: до 21 варианта (7 столбцов × 3 поворота цветов) — сеть заводится на 21 по той же причине, что Линии на 180.
export const GAMES={
  lines:{mode:MODE,n:180,make:s=>new NeonGame(s),play:playEpisode},
  tetcolor:{mode:tet.mode,n:21,make:s=>new tet.TetGame(s),play:tet.playEpisode},
};
const G=game=>GAMES[game]||GAMES.lines;
export function newLearner(game='lines'){const g=G(game),L=new Learner(blankState());L.mode(g.mode,g.n);return L}
export function setNetwork(L,net,game='lines'){const g=G(game),m=L.mode(g.mode,g.n);m.network={w1:net.w1.map(r=>r.slice()),b1:net.b1.slice(),w2:net.w2.slice(),b2:net.b2}}

// Замороженная проверка: ни choose, ни learn в ней не меняют мозг (frozenEvaluation).
export function evaluate(learner,variant,{seeds=EVAL_SEEDS,sensors='v2',onGame=null,game='lines'}={}){
  const rows=[],g=G(game);
  for(const seed of seeds){const r=g.play(learner,g.make(seed),{variant,sensors});rows.push({seed,...r});if(onGame)onGame(rows.length,seeds.length,r)}
  return {...summarize(rows),rows:rows.map(r=>({seed:r.seed,score:r.score,lines:r.lines,turns:r.turns,invalidMoves:r.invalidMoves}))};
}

// Обучение: партии подряд на зёрнах, которых нет среди проверочных. Останавливается по
// времени (ms), по числу партий (episodes) или когда shouldStop({elapsed,episodes,moves}) скажет «хватит».
export function train(learner,{ms=Infinity,episodes=Infinity,sensors='v2',boost=BOOST,now=()=>performance.now(),onEpisode=null,startEpisode=0,shouldStop=null,game='lines'}={}){
  const t0=now(),g=G(game);let ep=0,moves=0;
  while(ep<episodes&&now()-t0<ms&&!(shouldStop&&shouldStop({elapsed:now()-t0,episodes:ep,moves}))){
    const r=g.play(learner,g.make(TRAIN_SEED0+startEpisode+ep),{variant:'train',sensors,boost});
    ep++;moves+=r.moves;
    if(onEpisode)onEpisode({episode:startEpisode+ep,score:r.score,lines:r.lines,moves:r.moves,totalMoves:moves,elapsed:now()-t0});
  }
  return {episodes:ep,moves,ms:now()-t0};
}

// Мера «до → после» Школы Мухи v53 (Game/releases/v53/Game/brain/ui.js: startQuickProof,
// consumeProofOutcome, schoolRow): PROOF_TARGET=30 замороженных ходов ZERO, потом 30 ходов
// LEARNED; каждый ход — outcomeValue исхода (для Неон Линий это performance адаптера:
// очки/500 + потенциал доски), среднее; разница в процентах; «научилась» — больше PROVED_DELTA.
// Отличие одно: обе проверки начинаются с одного расклада (зерно 1000), в Школе — со случайных.
export const PROOF_TARGET=30;
export function schoolProof(learner,variant,{steps=PROOF_TARGET,seed0=EVAL_SEEDS[0],sensors='v2',game='lines'}={}){
  const vals=[],g=G(game);let seed=seed0;
  while(vals.length<steps)g.play(learner,g.make(seed++),{variant,sensors,maxMoves:steps-vals.length,onMove:m=>vals.push(outcomeValue(m.outcome))});
  return {value:mean(vals),n:vals.length,seeds:[seed0,seed-1]};
}
export function schoolVerdict(zero,learned){const d=Math.round((learned-zero)*100);return {zero,learned,delta:d,badge:d>PROVED_DELTA?'✓ НАУЧИЛАСЬ':d<-PROVED_DELTA?'↘ ХУЖЕ СЛУЧАЙНОЙ':'≈ ПОКА НЕ ЛУЧШЕ',line:`до ${Math.round(zero*100)}% → после ${Math.round(learned*100)}%`}}

export function networkOf(learner,game='lines'){const m=learner.state.modes[(GAMES[game]||{mode:game}).mode];return m?{w1:m.network.w1,b1:m.network.b1,w2:m.network.w2,b2:m.network.b2}:null}
