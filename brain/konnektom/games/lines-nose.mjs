// Неон Линии для грибовидного тела: варианты = законные ходы (до 180, как у адаптера), «запах» хода —
// 10 датчиков v2 (как у 40-нейронной сети) + 4 признака доски (свободно, занято, линий собрано, есть особый шар) = 14 × 5 уровней = 70 каналов.
// Появление новых шаров случайно — запах берётся до него (что муха знает в момент выбора).
import {NeonGame} from '../../../web/muha/neon-sim.mjs';import * as E from '../../../web/muha/neon-env.mjs';
export const LEVELS=5,FEATS=14,CHANNELS=FEATS*LEVELS;
const lvl=v=>Math.max(0,Math.min(LEVELS-1,Math.floor(Math.max(0,Math.min(1,v))*LEVELS)));
export function makeLinesNose(){let game,obs,acts;
  return {id:'neon-lines',title:'Неон Линии',channels:CHANNELS,
    reset(seed){game=new NeonGame(seed);obs=E.observe(game);acts=null},
    candidates(){if(obs.terminal)return [];acts=E.getActions(obs,'v2');const bf=obs.features.slice(0,5);const board=[bf[0],bf[1],bf[2],Math.max(bf[3],bf[4])];
      return acts.map(a=>({id:a.id,channels:[...a.features,...board].map((v,j)=>j*LEVELS+lvl(v))}))},
    pick(i){const a=acts[i],r=E.act(game,a),next=E.observe(game),ev=E.evaluate(obs,next,r);obs=next;return {reward:ev.reward,done:!!ev.terminal}},
    result(){return {score:game.score,lines:game.lines,turns:game.turns,higherIsBetter:true}}};
}
