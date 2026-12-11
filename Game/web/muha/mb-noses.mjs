// «Нос» мухи для игр: каждый вариант хода → набор каналов (признак × уровень), каждый канал — один PN на каждой стороне.
// Тетколор: 10 датчиков хода (как у 40-нейронной сети) + высоты 7 столбцов после хода = 17 × 5 = 85 каналов.
// Неон Линии: 10 датчиков хода v2 + 4 признака доски (свободно, занято, линий, особый шар) = 14 × 5 = 70 каналов.
// options(game) работает с живой партией (поединок); make*() — адаптер для обучения (reset/candidates/pick/result).
import {TetGame,W,H,cells,resolve} from './tet-sim.mjs';import * as TE from './tet-env.mjs';
import {NeonGame} from './neon-sim.mjs';import * as NE from './neon-env.mjs';
const LEVELS=5,lvl=v=>Math.max(0,Math.min(LEVELS-1,Math.floor(Math.max(0,Math.min(1,v))*LEVELS)));
function heightsAfter(board,p,x,y){if(y<0)return Array(W).fill(1);const b=board.map(r=>r.slice());for(const q of cells(p,x,y))b[q.y][q.x]=q.c;const r=resolve(b).board;
  return Array.from({length:W},(_,cx)=>{for(let cy=0;cy<H;cy++)if(r[cy][cx]!==null)return (H-cy)/H;return 0})}
export const TET={channels:17*LEVELS,
  options(game,obs=TE.observe(game)){if(obs.terminal)return [];return TE.getActions(obs,game).map(a=>{const {x,k}=a.payload;const p={...obs.piece,colors:[0,1,2].map(i=>obs.piece.colors[(i+k)%3])};const y=game.dropY(p,x);
    return {id:a.id,action:a,channels:[...a.features,...heightsAfter(obs.board,p,x,y??-1)].map((v,j)=>j*LEVELS+lvl(v))}})}};
export const LINES={channels:14*LEVELS,
  options(game,obs=NE.observe(game)){if(obs.terminal)return [];const bf=obs.features.slice(0,5),board=[bf[0],bf[1],bf[2],Math.max(bf[3],bf[4])];
    return NE.getActions(obs,'v2').map(a=>({id:a.id,action:a,channels:[...a.features,...board].map((v,j)=>j*LEVELS+lvl(v))}))}};
function adapter(N,E,Make,id,title,result){let game,obs,opts;
  return {id,title,channels:N.channels,
    reset(seed){game=new Make(seed);obs=E.observe(game);opts=null},
    candidates(){opts=N.options(game,obs);return opts},
    pick(i){const a=opts[i].action,r=E.act(game,a),next=E.observe(game),ev=E.evaluate(obs,next,r);obs=next;return {reward:ev.reward,done:!!next.terminal||!!ev.terminal}},
    result(){return result(game)},
    doska(){return {board:game.board.map(r=>r.slice()),score:game.score,linii:game.lines??game.cleared??0}}}}// для экрана роста: что сейчас на её доске
export const makeTetNose=()=>adapter(TET,TE,TetGame,'tetcolor','Тетколор',g=>({score:g.score,pieces:g.pieces,higherIsBetter:true}));
export const makeLinesNose=()=>adapter(LINES,NE,NeonGame,'neon-lines','Неон Линии',g=>({score:g.score,lines:g.lines,turns:g.turns,higherIsBetter:true}));
