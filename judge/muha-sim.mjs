// Счёт мухи для зерна — на сервере, без браузера: правила судьи (lines.cjs / tetcolor.cjs) + тот же выбор хода,
// что у живой мухи на странице (web/muha/duel-core.mjs) + те же веса (mb-data.json). Муха делает FLY_MOVES ходов
// или до конца партии. Сверка с живой мухой: judge/sverka-muhi.cjs.
import fs from 'node:fs';import {createRequire} from 'node:module';import path from 'node:path';import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url)),WEB=path.join(HERE,'..','web','muha'),require=createRequire(import.meta.url);
const L=require('./lines.cjs'),T=require('./tetcolor.cjs');
const {fromData,MBFly,wFromB64}=await import(path.join(WEB,'mb-fly.mjs'));const {TET,LINES}=await import(path.join(WEB,'mb-noses.mjs'));
const C=await import(path.join(WEB,'duel-core.mjs'));
const DATA=JSON.parse(fs.readFileSync(path.join(WEB,'mb-data.json'),'utf8')),MB=fromData(DATA.circuit);
export const FLY_MOVES=C.FLY_MOVES;
export function makeFly(game,sila){const N=game==='tetcolor'?TET:LINES,f=new MBFly(MB,{channels:N.channels,seed:1});// sila: 'novorozhdennaya' | 'obuchennaya' (полная) | 'obuchennaya:k' (уровень k — снимок web/muha/urovni/<игра>-k.json, если есть) | {w}
  const ur=typeof sila==='string'&&/^obuchennaya:(\d)$/.exec(sila),fail=ur&&path.join(WEB,'urovni',`${game}-${ur[1]}.json`);
  if(sila==='obuchennaya'||(ur&&!fs.existsSync(fail)))f.w=wFromB64(DATA.games[game].weights).slice();
  else if(ur)f.w=wFromB64(JSON.parse(fs.readFileSync(fail,'utf8')).weights);else if(sila&&sila.w)f.w=sila.w.slice();return f}
// → {score, moves, log} — log в том же виде, что пишет игра (судья его примет).
export function flyGame(game,sila,seed,moves=C.FLY_MOVES[game]){const fly=makeFly(game,sila),rand=C.tieRandom(seed),log=[];
  if(game==='lines'){const g=L.newGame(seed);
    for(let i=0;i<moves&&!g.gameOver;i++){const st={board:g.board,nextColors:g.nextColors,score:g.score,lines:g.lines,turns:g.turns,wildLife:g.wildLife,wildBorn:g.wildBorn,started:true,gameOver:g.gameOver,locked:false};
      const d=C.decideLines(fly,st,rand);if(!d)break;const why=L.move(g,d.from[0],d.from[1],d.to[0],d.to[1]);if(why)throw new Error('муха сделала незаконный ход: '+why);log.push([d.from[0],d.from[1],d.to[0],d.to[1]])}
    return {score:g.score,moves:log.length,log}}
  let board=T.emptyBoard(),score=0;
  for(let n=0;n<moves;n++){const piece=T.newPiece(seed,n);if(!T.canPlace(board,piece,piece.x,piece.y))break;
    const d=C.decideTet(fly,{board,piece,score,pieces:n,gameOver:false},rand);if(!d||d.y===null||d.y<0)break;
    const entry=[n,d.x,d.y,piece.horizontal?1:0,...d.colors],r=T.place(seed,board,n,entry);if(r.why)throw new Error('муха: '+r.why);board=r.board;score+=r.points;log.push(entry)}
  return {score,moves:log.length,log}}
if(process.argv[1]===fileURLToPath(import.meta.url)){const [game='lines',sila='obuchennaya',s0='1',cnt='5']=process.argv.slice(2);
  for(let i=0;i<+cnt;i++){const seed=+s0+i,t0=performance.now(),r=flyGame(game,sila,seed);console.log(game,sila,seed,'счёт',r.score,'ходов',r.moves,Math.round(performance.now()-t0)+' мс')}}
