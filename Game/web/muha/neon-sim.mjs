// Правила Неон Линий без экрана: поле, путь, линии, очки, особые шары, этапы.
// Перенесено из Game/releases/v52/Game/brain/games/neon-lines/game.js
// (restart, freshBoard, rollNext, handleCell, spawnBalls, removeMatches,
// explode, breakStones, matches, findPath). Анимации, звук, откаты, рекорды и
// подсказки выкинуты: муха их не видит, а очки от них не зависят.
// Случай — свой генератор с зерном, а не Math.random: так «до» и «после»
// меряются на одних и тех же начальных раскладах.

export const SIZE=9,NCOLORS=7,WILD=7,BOMB=8,STONE=9;
const STAGE_AT=[0,10,22];
const WILD_RATE=.018,BOMB_RATE=.032,STONE_RATE=.05,FIRST_PITY=8,LATER_PITY=22;
const DIRS=[[1,0],[-1,0],[0,1],[0,-1]];

export function prng(seed){let x=(seed>>>0)||0x9e3779b9;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}}

export class NeonGame{
  constructor(seed=1){this.seed=seed>>>0;this.rand=prng(this.seed);this.restart()}
  stage(){return STAGE_AT.filter(t=>this.lines>=t).length}
  ballsPerTurn(){return 2+this.stage()}
  randomColor(){return Math.floor(this.rand()*NCOLORS)}
  countOf(kind){let n=0;for(const row of this.board)for(const v of row)if(v===kind)n++;return n}
  wildAt(){for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++)if(this.board[y][x]===WILD)return[x,y];return null}
  wildLeft(){return this.wildLife?this.wildLife-(this.turns-this.wildBorn):0}
  freeCells(){const out=[];for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++)if(this.board[y][x]===null)out.push([x,y]);return out}
  rollNext(){
    const queue=Array.from({length:this.ballsPerTurn()},()=>this.randomColor());
    const put=v=>{queue[Math.floor(this.rand()*queue.length)]=v};
    this.dryTurns+=1;
    const roll=this.dryTurns>=(this.specialsSeen===0?FIRST_PITY:LATER_PITY)?0:this.rand();
    let came=false;
    if(!this.wildAt()&&roll<WILD_RATE){put(WILD);came=true}
    else if(this.countOf(BOMB)===0&&roll<BOMB_RATE){put(BOMB);came=true}
    else if(this.stage()>=2&&this.countOf(STONE)<2&&roll<STONE_RATE){put(STONE);came=true}
    if(came){this.dryTurns=0;this.specialsSeen+=1}
    return queue}
  freshBoard(){const b=Array.from({length:SIZE},()=>Array(SIZE).fill(null));for(let i=0;i<5;i++){let x,y;do{x=Math.floor(this.rand()*SIZE);y=Math.floor(this.rand()*SIZE)}while(b[y][x]!==null);b[y][x]=this.randomColor()}return b}
  restart(){this.dryTurns=0;this.specialsSeen=0;this.lines=0;this.board=this.freshBoard();this.wildLife=0;this.wildBorn=0;this.score=0;this.turns=0;this.nextColors=this.rollNext();this.gameOver=false;return this.snapshot()}
  findPath(from,to){
    const b=this.board,k=(x,y)=>y*SIZE+x,seen=new Set([k(...from)]),queue=[from];
    for(let i=0;i<queue.length;i++){const[x,y]=queue[i];if(x===to[0]&&y===to[1])return true;
      for(const[dx,dy]of DIRS){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=SIZE||ny>=SIZE||seen.has(k(nx,ny))||b[ny][nx]!==null)continue;seen.add(k(nx,ny));queue.push([nx,ny])}}
    return false}
  matches(){
    const b=this.board,result=new Set();
    for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
      if(b[y][x]===null)continue;
      for(const[dx,dy]of[[1,0],[0,1],[1,1],[1,-1]]){
        const run=[];let color=null;
        for(let cx=x,cy=y;;cx+=dx,cy+=dy){
          const v=b[cy]?.[cx];
          if(v===null||v===undefined)break;
          if(v===BOMB||v===STONE)break;
          if(v!==WILD){if(color===null)color=v;else if(v!==color)break}
          run.push(cy*SIZE+cx)}
        if(run.length>=5&&color!==null)run.forEach(c=>result.add(c))}}
    return result}
  breakStones(cleared){let n=0;for(const c of cleared){const cx=c%SIZE,cy=Math.floor(c/SIZE);for(const[dx,dy]of DIRS){const x=cx+dx,y=cy+dy;if(this.board[y]?.[x]===STONE){this.board[y][x]=null;n++}}}return n}
  explode(x,y){let hit=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;if(this.board[ny]?.[nx]!==null&&this.board[ny]?.[nx]!==undefined){this.board[ny][nx]=null;hit++}}this.score+=hit*5;return true}
  removeMatches(found){
    if(!found.size)return false;
    const usedWild=[...found].some(c=>this.board[Math.floor(c/SIZE)][c%SIZE]===WILD);
    for(const c of found)this.board[Math.floor(c/SIZE)][c%SIZE]=null;
    if(usedWild)this.wildLife=0;
    this.breakStones(found);
    const was=this.stage();this.lines+=1;const now=this.stage();
    this.score+=50+(found.size-5)*40+(usedWild?100:0);
    if(now>was){while(this.nextColors.length<this.ballsPerTurn())this.nextColors.push(this.randomColor())}
    return true}
  spawnBalls(){
    const free=this.freeCells();
    for(const color of this.nextColors){if(!free.length)break;const i=Math.floor(this.rand()*free.length),[x,y]=free.splice(i,1)[0];this.board[y][x]=color;if(color===WILD){this.wildLife=5+Math.floor(this.rand()*5);this.wildBorn=this.turns}}
    this.nextColors=this.rollNext();
    this.removeMatches(this.matches())}
  // Тот же порядок, что у человека в handleCell: доехал → бомба или линия → иначе новые шары → ход засчитан → волшебный тает → поле полно.
  move(from,to){
    if(this.gameOver)return {applied:false,reason:'game-over'};
    const[sx,sy]=from,[tx,ty]=to,ok=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<SIZE&&y<SIZE;
    if(!ok(sx,sy)||!ok(tx,ty))return {applied:false,reason:'out-of-bounds'};
    const color=this.board[sy][sx];
    if(color===null||color===STONE||this.board[ty][tx]!==null)return {applied:false,reason:'illegal-occupancy'};
    if(!this.findPath([sx,sy],[tx,ty]))return {applied:false,reason:'unreachable'};
    const before={score:this.score,turns:this.turns,lines:this.lines};
    this.board[sy][sx]=null;this.board[ty][tx]=color;
    const blew=color===BOMB?this.explode(tx,ty):false;
    const matched=blew?false:this.removeMatches(this.matches());
    if(!blew&&!matched)this.spawnBalls();
    this.turns+=1;
    const wild=this.wildAt();
    if(wild&&this.wildLeft()<=0){this.board[wild[1]][wild[0]]=null;this.wildLife=0}
    else if(!wild)this.wildLife=0;
    if(this.freeCells().length===0)this.gameOver=true;
    return {applied:this.turns>before.turns,from:[sx,sy],to:[tx,ty],scoreDelta:this.score-before.score,linesDelta:this.lines-before.lines,turnDelta:this.turns-before.turns,gameOver:this.gameOver,score:this.score,lines:this.lines,turns:this.turns}}
  // Та же форма, что у window.__FlyBoxLinesBridge.snapshot() в игре.
  snapshot(){return {ready:true,board:this.board.map(r=>r.slice()),nextColors:[...this.nextColors],score:this.score,turns:this.turns,lines:this.lines,stage:this.stage(),started:true,gameOver:this.gameOver,locked:false,free:this.freeCells().length,wildLeft:this.wildLeft()}}
}
