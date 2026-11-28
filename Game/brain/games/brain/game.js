const canvas=document.querySelector('#game'),ctx=canvas.getContext('2d'),scoreEl=document.querySelector('#score'),linesEl=document.querySelector('#lines'),piecesEl=document.querySelector('#pieces'),levelEl=document.querySelector('#level'),policyEl=document.querySelector('#policy'),overEl=document.querySelector('#over');
const W=10,H=20,CELL=30;
const COLORS=['#0000','#66d9ff','#ffd166','#ef476f','#9b5de5','#06d6a0','#f78c6b','#8ea8ff'];
const SHAPES={
 I:[[[0,0],[1,0],[2,0],[3,0]],[[1,-1],[1,0],[1,1],[1,2]]],
 O:[[[0,0],[1,0],[0,1],[1,1]]],
 T:[[[0,0],[-1,0],[1,0],[0,1]],[[0,0],[0,-1],[0,1],[1,0]],[[0,0],[-1,0],[1,0],[0,-1]],[[0,0],[0,-1],[0,1],[-1,0]]],
 S:[[[0,0],[1,0],[0,1],[-1,1]],[[0,0],[0,1],[1,0],[1,-1]]],
 Z:[[[0,0],[-1,0],[0,1],[1,1]],[[0,0],[0,1],[-1,0],[-1,-1]]],
 J:[[[0,0],[-1,0],[1,0],[-1,1]],[[0,0],[0,-1],[0,1],[1,1]],[[0,0],[-1,0],[1,0],[1,-1]],[[0,0],[0,-1],[0,1],[-1,-1]]],
 L:[[[0,0],[-1,0],[1,0],[1,1]],[[0,0],[0,-1],[0,1],[1,-1]],[[0,0],[-1,0],[1,0],[-1,-1]],[[0,0],[0,-1],[0,1],[-1,1]]]
};
const TYPES=Object.keys(SHAPES);
let board=[],piece=null,score=0,lines=0,pieces=0,gameOver=false,lastDrop=0,gravityMs=700,policyMode='train',lastManualAt=0;
const cloneBoard=()=>board.map(r=>r.slice());
function resetBoard(){board=Array.from({length:H},()=>Array(W).fill(0));score=0;lines=0;pieces=0;gameOver=false;gravityMs=700;spawn();syncHud();}
function spawn(){const type=TYPES[(Math.random()*TYPES.length)|0];piece={type,rot:0,x:4,y:0,color:TYPES.indexOf(type)+1};if(collides(piece.x,piece.y,piece.rot)){gameOver=true;overEl.classList.add('show')}else overEl.classList.remove('show')}
function cells(p=piece,x=p.x,y=p.y,r=p.rot){const rots=SHAPES[p.type],shape=rots[(r+rots.length)%rots.length];return shape.map(([dx,dy])=>[x+dx,y+dy])}
function collides(x,y,r){return cells(piece,x,y,r).some(([cx,cy])=>cx<0||cx>=W||cy>=H||(cy>=0&&board[cy][cx]))}
function lock(){for(const [x,y] of cells())if(y>=0&&y<H&&x>=0&&x<W)board[y][x]=piece.color;pieces++;let cleared=0;for(let y=H-1;y>=0;y--){if(board[y].every(Boolean)){board.splice(y,1);board.unshift(Array(W).fill(0));cleared++;y++}}if(cleared){const table=[0,100,300,500,800];score+=table[cleared]||1200;lines+=cleared;gravityMs=Math.max(180,700-Math.floor(lines/5)*55)}else score+=4;spawn();syncHud()}
function stepDown(){if(gameOver)return false;if(!collides(piece.x,piece.y+1,piece.rot)){piece.y++;return true}lock();return false}
function applyAction(i,{manual=false}={}){if(gameOver)return {applied:false,terminal:true,reason:'game-over'};let applied=false,lockedBefore=pieces,scoreBefore=score,linesBefore=lines;
 if(i===0&&!collides(piece.x-1,piece.y,piece.rot)){piece.x--;applied=true}
 else if(i===1&&!collides(piece.x+1,piece.y,piece.rot)){piece.x++;applied=true}
 else if(i===2){const nr=(piece.rot+1)%SHAPES[piece.type].length;if(!collides(piece.x,piece.y,nr)){piece.rot=nr;applied=true}else{for(const kick of [-1,1,-2,2])if(!collides(piece.x+kick,piece.y,nr)){piece.x+=kick;piece.rot=nr;applied=true;break}}}
 else if(i===3){let moved=0;while(!collides(piece.x,piece.y+1,piece.rot)){piece.y++;moved++}lock();applied=true}
 else if(i===4){applied=stepDown()||pieces>lockedBefore}
 if(manual)lastManualAt=Date.now();draw();return {applied,terminal:gameOver,scoreDelta:score-scoreBefore,linesDelta:lines-linesBefore,pieceLocked:pieces>lockedBefore};}
function boardMetrics(b=board){const heights=Array(W).fill(0),holes=Array(W).fill(0);for(let x=0;x<W;x++){let seen=false;for(let y=0;y<H;y++){if(b[y][x]){if(!seen){heights[x]=H-y;seen=true}}else if(seen)holes[x]++}}let bump=0;for(let i=1;i<W;i++)bump+=Math.abs(heights[i]-heights[i-1]);return {heights,holes:holes.reduce((a,b)=>a+b,0),aggregate:heights.reduce((a,b)=>a+b,0),bump,max:Math.max(...heights)}}
function snapshot(){const b=cloneBoard(),m=boardMetrics(b),pieceIndex=Math.max(0,TYPES.indexOf(piece?.type));const features=[...m.heights.map(h=>h/H),m.holes/30,m.aggregate/120,m.bump/80,m.max/H,pieceIndex/6,(piece?.x??4)/9,(piece?.rot??0)/3,lines/40,score/5000].map(v=>Math.max(0,Math.min(1,Number(v)||0)));const context=`p${piece?.type||'X'}|r${piece?.rot||0}|x${Math.floor((piece?.x??4)/2)}|h${Math.min(4,Math.floor(m.max/4))}|holes${Math.min(4,Math.floor(m.holes/2))}|b${Math.min(4,Math.floor(m.bump/8))}`;return {ready:true,idle:false,terminal:gameOver,features,context,summary:`TETRIS · счёт ${score} · линии ${lines} · фигуры ${pieces} · автопилот OFF`,score,lines,pieces,board:b,boardMetrics:m,piece:{type:piece?.type,x:piece?.x,y:piece?.y,rot:piece?.rot},gameOver}}
function evaluate(prev,next,result){const ds=next.score-prev.score,dl=next.lines-prev.lines,locked=next.pieces-prev.pieces,pm=prev.boardMetrics||{},nm=next.boardMetrics||{};let reward=dl*1.4+ds/250;if(locked>0){reward+=(Number(pm.holes||0)-Number(nm.holes||0))*.09+(Number(pm.aggregate||0)-Number(nm.aggregate||0))*.012+(Number(pm.bump||0)-Number(nm.bump||0))*.006-.015}else reward-=.002;if(!result?.applied)reward-=.025;if(next.gameOver)reward-=1.5;reward=Math.max(-2,Math.min(2,reward));const survival=Math.max(0,1-(Number(nm.max||0)/H));const performance=Math.max(0,Math.min(1,lines/20+score/6000+survival*.18-Number(nm.holes||0)*.02));return {reward,success:dl>0||ds>=100||locked>0&&reward>.03,performance,terminal:next.gameOver,summary:dl>0?`линии +${dl} · score +${ds}`:locked>0?`фигура поставлена · holes ${nm.holes} · height ${nm.max}`:result?.applied?'реальный keyboard-action':'NO-OP'};}
function syncHud(){scoreEl.textContent=score;linesEl.textContent=lines;piecesEl.textContent=pieces;levelEl.textContent=1+Math.floor(lines/5);policyEl.textContent=policyMode==='zero'?'ONE FLYBRAIN · ZERO RANDOM':'ONE FLYBRAIN · '+policyMode.toUpperCase()}
function draw(){ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#04070b';ctx.fillRect(0,0,canvas.width,canvas.height);for(let y=0;y<H;y++)for(let x=0;x<W;x++){ctx.strokeStyle='#101823';ctx.strokeRect(x*CELL,y*CELL,CELL,CELL);const v=board[y][x];if(v){ctx.fillStyle=COLORS[v];ctx.fillRect(x*CELL+2,y*CELL+2,CELL-4,CELL-4)}}if(!gameOver&&piece)for(const [x,y] of cells())if(y>=0){ctx.fillStyle=COLORS[piece.color];ctx.fillRect(x*CELL+2,y*CELL+2,CELL-4,CELL-4);ctx.strokeStyle='#dff7ff88';ctx.strokeRect(x*CELL+3,y*CELL+3,CELL-6,CELL-6)}syncHud()}
function loop(t){if(!gameOver&&t-lastDrop>=gravityMs){stepDown();lastDrop=t;draw()}requestAnimationFrame(loop)}
const keyToAction={ArrowLeft:0,ArrowRight:1,ArrowUp:2,' ':3,Space:3,ArrowDown:4};
window.addEventListener('keydown',e=>{const i=keyToAction[e.key]??keyToAction[e.code];if(i===undefined)return;e.preventDefault();applyAction(i,{manual:true})});
canvas.addEventListener('pointerdown',()=>canvas.focus());
window.FlyBoxGame={mode:'brain',version:'46.0-owned-tetris',appBuild:'56.0.0-school-insight',learningRevision:45,profile:'tetris-owned-no-autoplay',actions:[{id:'left',label:'← влево'},{id:'right',label:'→ вправо'},{id:'rotate',label:'↑ вращает'},{id:'drop',label:'Space бросает'},{id:'down',label:'↓ вниз'}],interval:115,settleMs:70,policy:{epsilonStart:1,epsilonFloor:.05,epsilonDecayOutcomes:360},async start(){return {ok:true,source:'owned-tetris',autopilot:false}},async observe(){return snapshot()},async act(i){return applyAction(i)},async evaluate(prev,i,next,result){return evaluate(prev,next,result)},async reset(){resetBoard();draw();return {ok:true}},setPolicyMode(m){policyMode=m;syncHud();return m},describeAction(i){return this.actions[i]?.label||`Tetris ${i}`},async unlockAudio(){return true}};
resetBoard();draw();requestAnimationFrame(loop);
