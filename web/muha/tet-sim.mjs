// Правила Тетколора без экрана — перенесено из ~/dev/Zakriva/tetcolor-columns/app/page.tsx
// (newPiece, canPlace, collapse, findMatches, drop/animateCascade): стакан 7×16, тройка из 5 цветов
// (вертикальная, изредка горизонтальная), цвета переставляются по кругу, три и больше в ряд по любой
// линии сгорают, остальное осыпается, каскад: очки += размер² × 2^(каскад−1). Партия кончается,
// когда новая тройка не помещается или тройка легла, торча над стаканом.
// Отличие одно: случай — свой генератор с зерном (как в neon-sim.mjs), чтобы у тебя и мухи
// были одни и те же тройки.
import {prng} from './neon-sim.mjs';

export const W=7,H=16,NCOLORS=5;
const DIRS=[[1,0],[0,1],[1,1],[1,-1]];
export const emptyBoard=()=>Array.from({length:H},()=>Array(W).fill(null));

export function findMatches(board){
  const matched=new Set();
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const c=board[y][x];if(c===null)continue;
    for(const[dx,dy]of DIRS){
      const px=x-dx,py=y-dy;
      if(px>=0&&px<W&&py>=0&&py<H&&board[py][px]===c)continue;
      const run=[];
      for(let cx=x,cy=y;cx>=0&&cx<W&&cy>=0&&cy<H&&board[cy][cx]===c;cx+=dx,cy+=dy)run.push(cy*W+cx);
      if(run.length>=3)run.forEach(i=>matched.add(i));
    }
  }
  return matched;
}
export function collapse(board){const next=emptyBoard();for(let x=0;x<W;x++){let w=H-1;for(let y=H-1;y>=0;y--)if(board[y][x]!==null)next[w--][x]=board[y][x]}return next}
// Каскад после того, как тройка легла: возвращает доску, очки, число каскадов, сгоревших клеток.
export function resolve(board){
  let b=board,points=0,cascade=0,cleared=0;
  for(;;){const m=findMatches(b);if(!m.size)break;cascade++;cleared+=m.size;b=b.map((row,y)=>row.map((c,x)=>m.has(y*W+x)?null:c));b=collapse(b);points+=m.size*m.size*2**(cascade-1)}
  return {board:b,points,cascade,cleared};
}
export const cells=(p,x=p.x,y=p.y)=>p.colors.map((c,i)=>({c,x:x+(p.horizontal?i:0),y:y+(p.horizontal?0:i)}));
export function canPlace(board,p,x=p.x,y=p.y){return cells(p,x,y).every(q=>q.x>=0&&q.x<W&&q.y<H&&(q.y<0||board[q.y][q.x]===null))}
export const rotateColors=(colors,k)=>{let c=colors.slice();for(let i=0;i<k;i++)c=[c[1],c[2],c[0]];return c};

export class TetGame{
  constructor(seed=1){this.seed=seed>>>0;this.rand=prng(this.seed);this.board=emptyBoard();this.score=0;this.pieces=0;this.cleared=0;this.gameOver=false;this.piece=this.newPiece();if(!canPlace(this.board,this.piece))this.gameOver=true}
  newPiece(){const horizontal=this.rand()<.1;return {x:horizontal?Math.floor((W-3)/2):Math.floor(W/2),y:horizontal?-1:-3,colors:Array.from({length:3},()=>Math.floor(this.rand()*NCOLORS)),horizontal}}
  level(){return Math.floor(this.pieces/8)+1}
  // Скорость падения у человека — как в игре: max(125, 620 − (уровень−1)·50) мс на клетку.
  gravityMs(){return Math.max(125,620-(this.level()-1)*50)}
  // Куда ляжет тройка, если бросить её в столбец x (не проверяя, можно ли туда сдвинуться по пути).
  dropY(p,x){let y=p.y;if(!canPlace(this.board,p,x,y))return null;while(canPlace(this.board,p,x,y+1))y++;return y}
  // Достижимые столбцы: сдвиг от точки появления без упора (как стрелками у человека).
  reachable(p=this.piece){const out=[p.x];for(const d of[-1,1]){let x=p.x;while(canPlace(this.board,p,x+d,p.y)){x+=d;out.push(x)}}return out.sort((a,b)=>a-b)}
  // Ход: перекрутить цвета k раз, увести в столбец x, бросить. Возвращает итог как move() у Линий.
  place(x,k=0){
    if(this.gameOver)return {applied:false,reason:'game-over'};
    const p={...this.piece,colors:rotateColors(this.piece.colors,k)};
    if(!this.reachable(p).includes(x))return {applied:false,reason:'unreachable'};
    const y=this.dropY(p,x);if(y===null)return {applied:false,reason:'blocked'};
    return this.commit({...p,x,y});
  }
  // Тройка легла там, где она есть (её довёл человек или place): как drop() в игре —
  // торчит над стаканом → партия окончена; иначе сгорание с каскадом и новая тройка.
  commit(p){
    if(this.gameOver)return {applied:false,reason:'game-over'};
    if(!canPlace(this.board,p)||canPlace(this.board,p,p.x,p.y+1))return {applied:false,reason:'not-resting'};
    const x=p.x,y=p.y,before=this.score;
    if(y<0){this.gameOver=true;return {applied:true,scoreDelta:0,gameOver:true,score:this.score,pieces:this.pieces}}
    const placed=this.board.map(r=>r.slice());for(const q of cells(p,x,y))placed[q.y][q.x]=q.c;
    const r=resolve(placed);this.board=r.board;this.score+=r.points;this.cleared+=r.cleared;this.pieces++;
    this.piece=this.newPiece();if(!canPlace(this.board,this.piece))this.gameOver=true;
    return {applied:true,scoreDelta:this.score-before,cascade:r.cascade,cleared:r.cleared,gameOver:this.gameOver,score:this.score,pieces:this.pieces};
  }
  snapshot(){return {board:this.board.map(r=>r.slice()),piece:{...this.piece,colors:this.piece.colors.slice()},score:this.score,pieces:this.pieces,cleared:this.cleared,gameOver:this.gameOver,level:this.level()}}
}
