// Тетколор для мухи — что она видит, из чего выбирает и за что получает награду. Своего адаптера
// у Project Brain для Тетколора нет, поэтому он здесь, по образцу датчиков v2 у Линий: наблюдение о
// последствии хода, а не совет — весов у датчиков нет, что важно, мозг узнаёт сам из награды.
// Ход — одно решение на тройку: в какой столбец её бросить и сколько раз перекрутить цвета.
import {W,H,TetGame,cells,canPlace,rotateColors,resolve} from './tet-sim.mjs';

export const mode='tetcolor';
export const policy={epsilonStart:1,epsilonFloor:.06,epsilonDecayOutcomes:240};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function heights(board){const h=Array(W).fill(0);for(let x=0;x<W;x++){for(let y=0;y<H;y++)if(board[y][x]!==null){h[x]=H-y;break}}return h}
function holes(board){let n=0;for(let x=0;x<W;x++){let roof=false;for(let y=0;y<H;y++){if(board[y][x]!==null)roof=true;else if(roof)n++}}return n}
function sameNear(board,list){let n=0;for(const q of list){if(q.y<0)continue;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const v=board[q.y+dy]?.[q.x+dx];if(v===q.c&&!list.some(o=>o.x===q.x+dx&&o.y===q.y+dy))n++}}return n}

export function observe(game){
  const s=game.snapshot(),h=heights(s.board),maxH=Math.max(...h),avgH=h.reduce((a,b)=>a+b,0)/W,ho=holes(s.board);
  const terminal=s.gameOver;
  return {terminal,features:[maxH/H,avgH/H,clamp(ho/20,0,1),clamp(s.score/600,0,1),clamp(s.pieces/100,0,1),s.piece.horizontal?1:0,(maxH>=12?1:0)],
    context:`h:${maxH<6?'low':maxH<11?'mid':'high'}|p:${s.piece.horizontal?'h':'v'}`,board:s.board,piece:s.piece,score:s.score,pieces:s.pieces,maxH,holes:ho,gameOver:s.gameOver};
}
// Все варианты: достижимый столбец × 3 поворота цветов (одинаковые цвета дают одинаковые варианты — убираем).
export function getActions(obs,game){
  if(obs.terminal)return [];
  const out=[],seen=new Set();
  for(let k=0;k<3;k++){
    const p={...obs.piece,colors:rotateColors(obs.piece.colors,k)};
    for(const x of game.reachable(p)){
      const key=`${x}:${p.colors.join('')}`;if(seen.has(key))continue;seen.add(key);
      const y=game.dropY(p,x);if(y===null)continue;
      out.push({id:`${x}/${k}`,payload:{x,k},features:tetFeatures(obs.board,p,x,y),index:out.length});
    }
  }
  return out;
}
export const SENSORS_TET=['сгорит клеток /9','каскадов /3','очков за ход /50','высота, где ляжет /16','высота стакана после /16','дыр после /10','соседей того же цвета /8','неровность после /16','столбец /6','тройка лежачая'];
export function tetFeatures(board,p,x,y){
  const list=cells(p,x,y),placed=board.map(r=>r.slice());
  if(y<0)return [0,0,0,1,1,1,0,1,x/6,p.horizontal?1:0];
  for(const q of list)placed[q.y][q.x]=q.c;
  const near=sameNear(placed,list),r=resolve(placed),h=heights(r.board),maxH=Math.max(...h);
  let bump=0;for(let i=1;i<W;i++)bump+=Math.abs(h[i]-h[i-1]);
  return [clamp(r.cleared/9,0,1),clamp(r.cascade/3,0,1),clamp(r.points/50,0,1),(H-y)/H,maxH/H,clamp(holes(r.board)/10,0,1),clamp(near/8,0,1),clamp(bump/16,0,1),x/6,p.horizontal?1:0];
}
export function act(game,chosen){const r=game.place(chosen.payload.x,chosen.payload.k);return {...r,selectedAction:chosen}}
// Награда: очки за ход, плюс за сгоревшее, минус за рост стакана и дыры; проигрыш — штраф.
// performance (для меры Школы v53): очки/300 плюс запас высоты — так же, как у Линий очки/500 плюс потенциал.
export function evaluate(prev,next,result){
  const valid=!!result?.applied,gained=valid?Math.max(0,next.score-prev.score):0,terminal=!!next.gameOver;
  const reward=!valid?-1:terminal?-1:clamp(gained/40+(result.cleared||0)*.04-Math.max(0,next.maxH-prev.maxH)*.04-Math.max(0,next.holes-prev.holes)*.03,-.6,2);
  const performance=clamp(next.score/300+(1-next.maxH/H)*.05,0,1);
  return {valid,reward,success:valid&&gained>0,performance,terminal,summary:!valid?'Ход не исполнен':terminal?'Стакан переполнен':gained>0?`+${gained} очков`:'Без очков'};
}
export function playEpisode(learner,game,{variant='train',boost=1,maxMoves=400,onMove=null}={}){
  let obs=observe(game),moves=0,invalid=0;
  const pol={...policy,policyVariant:variant,frozenEvaluation:variant!=='train'};
  while(!obs.terminal&&moves<maxMoves){
    const actions=getActions(obs,game);if(!actions.length)break;
    const choice=learner.choose(mode,obs.features,obs.context,actions,pol),chosen=choice.selectedAction||actions[choice.action];
    const result=act(game,chosen),next=observe(game),out=evaluate(obs,next,result);
    if(!out.valid)invalid++;
    if(variant==='train'){const na=out.terminal?[]:getActions(next,game);learner.learn(mode,obs.features,obs.context,choice,out.reward,next.features,next.context,na,{success:out.success,terminal:out.terminal,summary:out.summary,performance:out.performance,replayMultiplier:boost})}
    if(onMove)onMove({payload:chosen.payload,result,obs:next,outcome:out,choice});
    obs=next;moves++;
  }
  return {score:game.score,lines:game.cleared,turns:game.pieces,invalidMoves:invalid,moves,gameOver:game.gameOver};
}
// Ход мухи в поединке: лучший по её сети, без исследования и без обучения.
export function tetFlyMove(learner,game){const obs=observe(game);if(obs.terminal)return null;const acts=getActions(obs,game);if(!acts.length)return null;const ch=learner.choose(mode,obs.features,obs.context,acts,{...policy,policyVariant:'learned',frozenEvaluation:true});const a=ch.selectedAction;const r=game.place(a.payload.x,a.payload.k);return {...a.payload,result:r,stateVector:ch.stateVector,actionVector:ch.actionVector}}
export {TetGame};
