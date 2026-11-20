// Адаптер Неон Линий к контракту «выбор»: датчики v2 и награда как у 40-нейронной сети (web/muha/neon-env.mjs).
import {NeonGame} from '../../../web/muha/neon-sim.mjs';import * as E from '../../../web/muha/neon-env.mjs';
export function makeLines(){let game,obs,acts;
  return {id:'neon-lines',title:'Неон Линии',motor:'choose',
    reset(seed){game=new NeonGame(seed);obs=E.observe(game);acts=null},
    candidates(){if(obs.terminal)return [];acts=E.getActions(obs,'v2');return acts.map(a=>({id:a.id,sense:a.features.map(v=>Math.max(0,Math.min(1,v)))}))},
    pick(i){const a=acts[i],r=E.act(game,a),next=E.observe(game),ev=E.evaluate(obs,next,r);obs=next;return {reward:ev.reward,done:!!ev.terminal}},
    result(){return {score:game.score,lines:game.lines,turns:game.turns,higherIsBetter:true}}};
}
