// Ход мухи в поединке — одна и та же функция в браузере (duel.mjs) и на сервере (judge/muha-sim.mjs):
// доска его игры → те же датчики, что при обучении → лучший ход по памяти; ничьи решает зерно партии.
// Поэтому счёт мухи для зерна сервер знает заранее, а живая муха на странице набирает ровно его.
import {TET,LINES} from './mb-noses.mjs?v=3';import {canPlace} from './tet-sim.mjs';
export const FLY_MOVES={lines:30,tetcolor:85}; // сколько ходов делает муха за поединок (≈ минута в темпе его анимаций)
export function tieRandom(seed){let a=(seed^0x5EED)>>>0;return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export function linesView(st){return {snapshot:()=>({ready:true,board:st.board,nextColors:st.nextColors,score:st.score,turns:st.turns,lines:st.lines,started:st.started,gameOver:st.gameOver,locked:st.locked,free:st.board.flat().filter(v=>v===null).length,wildLeft:st.wildLife?st.wildLife-(st.turns-st.wildBorn):0})}}
// Тетколор: решает по тройке в точке появления (а не там, куда её уже стянуло тяготение) — так решение не зависит от темпа.
export const spawnOf=p=>({...p,x:p.horizontal?2:3,y:p.horizontal?-1:-3});
export function tetView(st){const board=st.board,piece=spawnOf(st.piece);return {snapshot:()=>({board,piece,score:st.score,pieces:st.pieces,gameOver:st.gameOver}),
  reachable:p=>{const out=[p.x];for(const d of[-1,1]){let x=p.x;while(canPlace(board,p,x+d,p.y)){x+=d;out.push(x)}}return out.sort((a,b)=>a-b)},
  dropY:(p,x)=>{let y=p.y;if(!canPlace(board,p,x,y))return null;while(canPlace(board,p,x,y+1))y++;return y}}}
// Лучший ход по памяти; ничьи — монеткой зерна. ties — сколько вариантов были равны лучшему (для «мыслей мухи», на выбор не влияет).
export function best(fly,opts,rand){let b=-Infinity,ix=[];opts.forEach((o,i)=>{const v=fly.value(fly.code(o.channels));if(v>b+1e-12){b=v;ix=[i]}else if(Math.abs(v-b)<=1e-12)ix.push(i)});const o=opts[ix[Math.floor(rand()*ix.length)]];o.ties=ix.length;return o}
// Решение мухи: Линии → {from,to}; Тетколор → {x,y,colors,k} (куда ляжет, цвета после k поворотов ⟳). null — ходить некуда.
export function decideLines(fly,st,rand){const opts=LINES.options(linesView(st));if(!opts.length)return null;const o=best(fly,opts,rand);return {from:o.action.payload.from,to:o.action.payload.to,n:opts.length,f:o.action.features,ties:o.ties}}
export function decideTet(fly,st,rand){const v=tetView(st),opts=TET.options(v);if(!opts.length)return null;const o=best(fly,opts,rand),{x,k}=o.action.payload,p=spawnOf(st.piece);
  const colors=[0,1,2].map(i=>p.colors[(i+k)%3]),y=v.dropY({...p,colors},x);return {x,k,y,colors,n:opts.length,f:o.action.features,ties:o.ties}}
