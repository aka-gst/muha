// Адаптер Тетколора к контракту «выбор»: те же датчики и награда, что у 40-нейронной сети (web/muha/tet-env.mjs).
import {TetGame} from '../../../web/muha/tet-sim.mjs';import * as E from '../../../web/muha/tet-env.mjs';
export function makeTetcolor(){let game,obs,acts;
  return {id:'tetcolor',title:'Тетколор',motor:'choose',
    reset(seed){game=new TetGame(seed);obs=E.observe(game);acts=null},
    candidates(){if(obs.terminal)return [];acts=E.getActions(obs,game);return acts.map(a=>({id:a.id,sense:a.features.map(v=>Math.max(0,Math.min(1,v)))}))},
    pick(i){const a=acts[i],r=E.act(game,a),next=E.observe(game),ev=E.evaluate(obs,next,r);obs=next;return {reward:ev.reward,done:!!next.terminal}},
    result(){return {score:game.score,pieces:game.pieces,higherIsBetter:true}}};
}
