// Датчики хода v2 для Неон Линий — то, что муха видит про каждый законный ход.
//
// Штатный адаптер v52 описывает ход координатами, кодом цвета и числом соседей
// того же цвета. Ряд он не видит: «поставлю рядом» и «продолжу четвёрку до пятёрки»
// для него почти одно и то же. На тех датчиках мозг v53 за 30 секунд: мера Школы — «научилась»
// в 2 из 5 прогонов (+1…+8), очки 13–32 за партию, медиана партии 0, критерии арены 4/4 — в 0 из 5
// (SENSORS=v52 RUNS=5 node tools/check-muha.mjs, ускоритель ×12, 02.10.2026; с мозгом v52 и ×1
// было 13–24 очка — дело не в ускорителе и не в версии мозга).
//
// Здесь те же 10 чисел на ход (больше мозг v52 не читает: первые 10 признаков
// действия), но про ряд: какой длины ряд получится через клетку, куда встанет
// шар, сгорит ли он, какой ряд шар разорвёт, уходя. Это наблюдение, а не совет:
// весов у датчиков нет, что из этого важно — мозг узнаёт сам из награды. Проверка:
// необученная сеть с этими датчиками играет на уровне случайных ходов
// (tools/check-muha.mjs, контроль «до»).
import {WILD,BOMB} from './neon-sim.mjs';

const AXES=[[1,0],[0,1],[1,1],[1,-1]];
// Самый длинный ряд одного цвета через (x,y); волшебный шар подходит к любому.
function runThrough(b,x,y){
  let best=1;
  const base=b[y][x],colors=base===WILD?[0,1,2,3,4,5,6]:[base];
  for(const[dx,dy]of AXES)for(const c of colors){
    let n=1;
    for(const s of[1,-1])for(let k=1;k<9;k++){const v=b[y+dy*k*s]?.[x+dx*k*s];if(v===c||v===WILD)n++;else break}
    if(n>best)best=n}
  return best}

export const SENSORS_V2=['ряд через цель после хода /5','ход сжигает линию','ряд, который шар разрывает, уходя /5','соседи того же цвета у цели /8','занятые соседи у цели /8','пустых клеток /81','это волшебный шар','бомба: сколько снесёт /9','длина хода /16','близость к центру'];

export function moveFeaturesV2(board,move){
  const[fx,fy]=move.from,[tx,ty]=move.to,color=board[fy][fx];
  const before=color>=BOMB?1:runThrough(board,fx,fy);
  const b=board.map(r=>r.slice());b[fy][fx]=null;b[ty][tx]=color;
  let after=1,bombHit=0;
  if(color===BOMB){for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const v=b[ty+dy]?.[tx+dx];if(v!==null&&v!==undefined)bombHit++}}
  else after=runThrough(b,tx,ty);
  let same=0,occ=0;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const v=b[ty+dy]?.[tx+dx];if(v!=null)occ++;if(v===color&&color<BOMB)same++}
  let empty=0;for(const row of board)for(const v of row)if(v==null)empty++;
  return [Math.min(after,5)/5,after>=5?1:0,Math.min(before,5)/5,same/8,occ/8,empty/81,color===WILD?1:0,color===BOMB?bombHit/9:0,(Math.abs(tx-fx)+Math.abs(ty-fy))/16,1-(Math.abs(tx-4)+Math.abs(ty-4))/8];
}
