// Что муха видит, из чего выбирает и за что получает награду в Неон Линиях.
// Перенесено из Game/releases/v52/Game/brain/games/neon-lines/flybox-adapter.mjs
// без изменения формул: тот же вектор признаков, те же кандидаты, та же награда.
// Отличие одно — вместо моста к живой игре (window.__FlyBoxLinesBridge) здесь
// симулятор правил NeonGame с тем же snapshot()/move().
// Строки, помеченные «как в адаптере», tools/check-muha.mjs сверяет с исходником
// побуквенно: разойдутся — проверка красная.
import {legalMoves,validateBoard,situation} from '../flybrain/lines-rules.mjs';
import {moveFeaturesV2} from './sensors-v2.mjs';

export const mode='neon-lines';
export const policy={epsilonStart:1,epsilonFloor:.06,epsilonDecayOutcomes:240};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
// как в адаптере ↓
function cell(board,x,y){return board?.[y]?.[x]??null}
function same(a,b){return a!==null&&a!==undefined&&b!==null&&b!==undefined&&String(a)===String(b)}
function colorCode(v){const s=String(v??'');let h=0;for(const ch of s)h=(h*31+ch.charCodeAt(0))>>>0;return (h%17)/16}
function moveFeatures(board,move){const [fx,fy]=move.from,[tx,ty]=move.to,color=cell(board,fx,fy);let sameNear=0,occupiedNear=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const v=cell(board,tx+dx,ty+dy);if(v!=null)occupiedNear++;if(same(v,color))sameNear++}let empty=0;for(const row of board||[])for(const v of row||[])if(v==null)empty++;return [fx/8,fy/8,tx/8,ty/8,colorCode(color),sameNear/8,occupiedNear/8,(Math.abs(tx-fx)+Math.abs(ty-fy))/16,empty/81,1-(Math.abs(tx-4)+Math.abs(ty-4))/8]}
function candidateMoves(board){const all=legalMoves(board);if(all.length<=180)return all;const step=all.length/180,out=[];for(let i=0;i<180;i++)out.push(all[Math.floor(i*step)]);return out}
function boardPotential(board){let pairs=0,triples=0,quads=0,isolated=0;const dirs=[[1,0],[0,1],[1,1],[1,-1]];for(let y=0;y<9;y++)for(let x=0;x<9;x++){const color=cell(board,x,y);if(color==null)continue;let any=false;for(const [dx,dy] of dirs){const px=x-dx,py=y-dy;if(same(cell(board,px,py),color))continue;let run=1;for(let k=1;k<5;k++){if(!same(cell(board,x+dx*k,y+dy*k),color))break;run++}if(run>=2){any=true;pairs+=run===2?1:0;triples+=run===3?1:0;quads+=run>=4?1:0}}if(!any){for(let dy=-1;dy<=1&&!any;dy++)for(let dx=-1;dx<=1&&!any;dx++)if((dx||dy)&&same(cell(board,x+dx,y+dy),color))any=true;if(!any)isolated++}}return pairs*.018+triples*.065+quads*.18-isolated*.002}
// как в адаптере ↑

export function observe(game){
  const s={...game.snapshot()};s.legalCount=s.gameOver?0:legalMoves(s.board).length;
  if(!validateBoard(s.board))throw new Error('Неверное состояние доски');
  const pos=situation(s.board,s.lines),remaining=s.gameOver?0:s.legalCount,terminal=s.gameOver||remaining===0;
  return {ready:true,idle:false,terminal,features:[...pos.features,clamp(s.score/600,0,1),clamp(s.turns/100,0,1),clamp(s.lines/30,0,1),clamp(s.wildLeft/8,0,1),clamp(remaining/2000,0,1),clamp(boardPotential(s.board),-1,1)],context:pos.context,board:s.board,nextColors:s.nextColors,score:s.score,lines:s.lines,turns:s.turns,free:s.free,gameOver:s.gameOver,noLegalMoves:remaining===0,wildLeft:s.wildLeft};
}
// sensors: 'v2' — датчики ряда (sensors-v2.mjs), 'v52' — штатные датчики адаптера v52.
export function getActions(obs,sensors='v2'){if(obs?.gameOver||obs?.noLegalMoves)return [];const f=sensors==='v52'?moveFeatures:moveFeaturesV2;return candidateMoves(obs.board).map((m,i)=>({id:`${m.from.join(',')}→${m.to.join(',')}`,label:`${m.from.join(',')} → ${m.to.join(',')}`,payload:{from:m.from,to:m.to},features:f(obs.board,m),index:i}))}
// Та же «производительность», что evaluate() отдаёт в outcome.performance, — для чужих досок (запись модели).
export function performanceOf(score,board){return clamp(Number(score||0)/500+Math.max(0,boardPotential(board))*.08,0,1)}
export function act(game,chosen){const r=game.move(chosen.payload.from,chosen.payload.to);return {...r,selectedAction:chosen}}
export function evaluate(prev,next,result){
  // как в адаптере: формула награды
  const valid=!!result?.applied&&Number(result?.turnDelta)===1,gained=valid?Math.max(0,Number(next?.score||0)-Number(prev?.score||0)):0,cleared=valid?Math.max(0,Number(next?.lines||0)-Number(prev?.lines||0)):0,capacity=valid?Number(next.free||0)-Number(prev.free||0):0,terminal=!!next?.gameOver||!!next?.noLegalMoves||!!result?.terminal,potentialDelta=valid?boardPotential(next?.board)-boardPotential(prev?.board):0,reward=valid?clamp(gained/60+cleared*.25+(capacity>0?.07:0)-(capacity<0?Math.min(.12,-capacity*.025):0)+clamp(potentialDelta,-.14,.20),-.4,2):-1,performance=clamp(Number(next?.score||0)/500+Math.max(0,boardPotential(next?.board))*.08,0,1);
  return {valid,reward,success:valid&&gained>0,performance,terminal,summary:!valid?'Недопустимый/неисполненный ход':gained>0?`+${gained} очков · линий +${cleared}`:`Законный ход без очков · ${next?.free??'—'} пустых`};
}

// Одна партия тем же циклом, что Controller.step в core/controller.js:
// observe → getActions → learner.choose → act → observe → evaluate → learner.learn.
// variant: 'train' учится; 'zero' — случайные законные ходы, заморожено;
// 'learned' — лучший ход по сети, заморожено. Так их называет Evaluation Arena.
export function playEpisode(learner,game,{variant='train',boost=1,sensors='v2',maxMoves=400,onMove=null}={}){
  let obs=observe(game),moves=0,invalid=0;
  const pol={...policy,policyVariant:variant,frozenEvaluation:variant!=='train'};
  while(!obs.terminal&&moves<maxMoves){
    const actions=getActions(obs,sensors);if(!actions.length)break;
    const choice=learner.choose(mode,obs.features,obs.context,actions,pol),chosen=choice.selectedAction||actions[choice.action];
    const result=act(game,chosen),next=observe(game),out=evaluate(obs,next,result);
    if(!out.valid)invalid++;
    if(variant==='train'){const nextActions=out.terminal?[]:getActions(next,sensors);learner.learn(mode,obs.features,obs.context,choice,out.reward,next.features,next.context,nextActions,{success:out.success,terminal:out.terminal,summary:out.summary,performance:out.performance,replayMultiplier:boost})}
    if(onMove)onMove({from:chosen.payload.from,to:chosen.payload.to,result,obs:next,explored:choice.explored,outcome:out});
    obs=next;moves++;
  }
  return {score:game.score,lines:game.lines,turns:game.turns,invalidMoves:invalid,moves,gameOver:game.gameOver,noLegalMoves:obs.noLegalMoves};
}
