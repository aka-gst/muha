// Тетколор для грибовидного тела: варианты = все постановки (столбец × поворот цветов), у каждого — «запах» послесостояния.
// Каналы: 10 датчиков хода (как у 40-нейронной сети) + высоты 7 столбцов после хода = 17 признаков × 5 уровней = 85 каналов;
// активен один уровень на признак (17 активных каналов на запах).
import {TetGame,W,H,cells,resolve} from '../../../web/muha/tet-sim.mjs';import * as E from '../../../web/muha/tet-env.mjs';
export const LEVELS=5,FEATS=17,CHANNELS=FEATS*LEVELS;
const lvl=v=>Math.max(0,Math.min(LEVELS-1,Math.floor(Math.max(0,Math.min(1,v))*LEVELS)));
function heightsAfter(board,p,x,y){if(y<0)return Array(W).fill(1);const b=board.map(r=>r.slice());for(const q of cells(p,x,y))b[q.y][q.x]=q.c;const r=resolve(b).board;
  return Array.from({length:W},(_,cx)=>{for(let cy=0;cy<H;cy++)if(r[cy][cx]!==null)return (H-cy)/H;return 0})}
export function makeTetNose(){let game,obs,acts;
  return {id:'tetcolor',title:'Тетколор',channels:CHANNELS,
    reset(seed){game=new TetGame(seed);obs=E.observe(game);acts=null},
    candidates(){if(obs.terminal)return [];acts=E.getActions(obs,game);
      return acts.map(a=>{const {x,k}=a.payload;const p={...obs.piece,colors:[0,1,2].map(i=>obs.piece.colors[(i+k)%3])};const y=game.dropY(p,x);
        const f=[...a.features,...heightsAfter(obs.board,p,x,y??-1)];return {id:a.id,channels:f.map((v,j)=>j*LEVELS+lvl(v))}})},
    pick(i){const a=acts[i],r=E.act(game,a),next=E.observe(game),ev=E.evaluate(obs,next,r);obs=next;return {reward:ev.reward,done:!!next.terminal}},
    result(){return {score:game.score,pieces:game.pieces,higherIsBetter:true}}};
}
