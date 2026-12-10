// Руки мухи: решение — общий duel-core.mjs (тот же, что считает её счёт на сервере); здесь только ходы в его игре
// и её мысли словами (mysli.mjs). Линии — его тапом (анимация пути и сгорания), Тетколор — ⟳ ◀ ▶ и точная постановка.
import {t} from './i18n.mjs?v=22';import {FLY_MOVES,tieRandom,decideLines,decideTet} from './duel-core.mjs?v=2';
import {canPlace} from './tet-sim.mjs';import {mysliLines,mysliTet} from './mysli.mjs?v=1';
let S,hookOf;const $=id=>document.getElementById(id);
export function svyazat(state,kryuchok){S=state;hookOf=kryuchok}
export const KEY_MS=110;const LINES_PAUSE_MS=350;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const think=x=>{$('think').textContent=x};
export function flyThinks(x){if(S.you&&!S.flyDone)x=t('finishing',FLY_MOVES[S.game]-S.moves);think(x)}

// k — счётчики стороны (S — правая муха; в «смотреть» левая муха — S.lev), ramka — её рамка, mozg — её мозг, govorit — мысли в строку
export async function linesLoop(tok,k=S,ramka='fFly',mozg=null,govorit=true){
  const f=$(ramka),rand=tieRandom(S.seed),fly=mozg||S.fly;
  while(S.token===tok&&S.state!=='over'&&k.moves<FLY_MOVES.lines){
    const h=hookOf(f);if(!h){await sleep(100);continue}
    const st=h.state();if(st.gameOver)break;if(st.locked||!st.started){await sleep(60);continue}
    const t0=performance.now(),d=decideLines(fly,st,rand);if(!d)break;
    k.flyMs.push(performance.now()-t0);if(govorit)flyThinks(mysliLines(d));
    await h.move(d.from,d.to);k.moves++;await sleep(LINES_PAUSE_MS)}
  k.flyDone=true}

export async function tetLoop(tok,k=S,ramka='fFly',mozg=null,govorit=true){
  const f=$(ramka),rand=tieRandom(S.seed),fly=mozg||S.fly;let done=-1;
  while(S.token===tok&&S.state!=='over'&&k.moves<FLY_MOVES.tetcolor){
    const h=hookOf(f);if(!h){await sleep(100);continue}
    // новую тройку ждём часто (10 мс): у высокого стакана его тяготение (125 мс на 11-м уровне) успевало уронить её на место появления
    // раньше, чем муха ставила (сверка 28.11, зерно 31000: страница — конец партии на 84-й тройке, судья — 85 троек)
    const st=h.state();if(st.gameOver)break;if(!st.running||st.resolving||st.pieces===done){await sleep(10);continue}
    const t0=performance.now(),d=decideTet(fly,st,rand);if(!d){await sleep(40);continue}
    k.flyMs.push(performance.now()-t0);done=st.pieces;if(govorit)flyThinks(mysliTet(d));
    // Показ поворотов и сдвигов — только если тяготение не уронит тройку раньше, чем она дойдёт до места
    // (у высокого стакана успевало: на странице партия кончалась раньше, чем у сервера — 21.11, новорождённая).
    // темп мухи (пауза перед ходом) — только когда тяготение не успеет уронить тройку; у высокого стакана ставит сразу
    const safe=showSafe(st,d);if(safe)await sleep(KEY_MS);
    if(safe){
      for(let i=0;i<d.k;i++){hookOf(f).cycle();await sleep(KEY_MS)}
      for(let n=0;n<8;n++){const cur=hookOf(f).state();if(cur.pieces!==done||cur.piece.x===d.x)break;hookOf(f).move(Math.sign(d.x-cur.piece.x));await sleep(KEY_MS)}}
    // кладёт ровно туда, куда решила (так же считает сервер); на старой игре без placeAt — бросок
    if(hookOf(f).state().pieces===done){if(hookOf(f).placeAt)hookOf(f).placeAt(d.x,d.y,d.colors);else hookOf(f).hardDrop()}
    k.moves++;
    for(let w=0;w<60&&hookOf(f).state().pieces===done&&!hookOf(f).state().gameOver;w++)await sleep(25)}
  // счёт мухи фиксируется на её последнем ходе: дальше тяготение его игры может уронить ещё тройку сама (её ход не делала),
  // и счёт страницы ушёл бы от судьи (сверка 28.11: 86 троек против 85)
  for(let w=0;w<80&&hookOf(f).state().resolving;w++)await sleep(25);
  k.flyFinal=hookOf(f).state().score;k.flyDone=true}

function showSafe(st,d){
  const p=st.piece,board=st.board,level=Math.floor(st.pieces/8)+1,every=Math.max(125,620-(level-1)*50);
  const ms=(d.k+Math.abs(d.x-p.x)+2)*KEY_MS,fall=Math.ceil(ms/every)+1;
  // самое мелкое место по пути: на сколько рядов тройка может опуститься в каждом столбце от текущей высоты
  let room=Infinity;
  for(let x=Math.min(p.x,d.x);x<=Math.max(p.x,d.x);x++){let y=p.y;while(canPlace(board,p,x,y+1))y++;room=Math.min(room,y-p.y)}
  return room>fall}
