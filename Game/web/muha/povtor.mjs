// Повтор «как она тебя обыграла» (разбор Fable 27.11, «Добавить»): во время партии каждые 200 мс — снимок обеих досок
// из крючков его игр (только когда что-то изменилось). После партии — та же минута на холсте 1080×1080 за ~10 с (×6):
// слева твоя доска, справа доска мухи, сверху счёт. Холст — и ролик (MediaRecorder, webm), и картинка итога (png) для шаринга.
import {t} from './i18n.mjs?v=29';
const LINES_KONF=['red','yellow','green','blue','violet','pink','orange','wild','bomb','stone'];
const TET=['#ff2bd6','#efff00','#00ff85','#00d9ff','#9b5cff'];
const SIDE=1080,SKOROST=6;
let kadry=[],igra='lines',t0=0,posl='';
const kartinki={};
function konfeta(i){const k=LINES_KONF[i];if(!k)return null;if(!kartinki[k]){const im=new Image();im.src=`/lines/art/ball-konfeta-${k}.png?v=1`;kartinki[k]=im}return kartinki[k]}

export function nachat(g){kadry=[];igra=g;t0=performance.now();posl='';if(g==='lines')LINES_KONF.forEach((_,i)=>konfeta(i))}
// снимок: доски обоих и счёт; одинаковые подряд не храним
export function snimok(you,fly,sy,sf){
  if(!you?.board||!fly?.board)return;const key=JSON.stringify([you.board,fly.board,sy,sf]);if(key===posl)return;posl=key;
  kadry.push({ms:performance.now()-t0,you:you.board.map(r=>r.slice()),fly:fly.board.map(r=>r.slice()),sy,sf})}
export const estPovtor=()=>kadry.length>1;
export const ryad=()=>kadry.map(k=>[k.ms,k.sy,k.sf]); // счёт обоих по времени — для разбора поражения

function doska(ctx,board,x,y,w,h){
  const R=board.length,C=board[0].length,cell=Math.min(w/C,h/R),ox=x+(w-cell*C)/2,oy=y+(h-cell*R)/2;
  ctx.fillStyle='#0a101d';ctx.fillRect(ox-6,oy-6,cell*C+12,cell*R+12);ctx.strokeStyle='#74829b';ctx.lineWidth=4;ctx.strokeRect(ox-6,oy-6,cell*C+12,cell*R+12);
  for(let r=0;r<R;r++)for(let c=0;c<C;c++){
    const v=board[r][c],px=ox+c*cell,py=oy+r*cell;ctx.fillStyle='#111a29';ctx.fillRect(px+1,py+1,cell-2,cell-2);
    if(v===null||v===undefined)continue;
    if(igra==='lines'){const im=konfeta(v);if(im?.complete&&im.naturalWidth)ctx.drawImage(im,px+cell*.06,py+cell*.06,cell*.88,cell*.88);else{ctx.fillStyle='#ccc';ctx.beginPath();ctx.arc(px+cell/2,py+cell/2,cell*.35,0,7);ctx.fill()}}
    else{ctx.fillStyle=TET[v]||'#888';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=cell*.4;ctx.fillRect(px+2,py+2,cell-4,cell-4);ctx.shadowBlur=0}}}
// доска для экрана роста (rost.mjs): та же отрисовка конфет/стакана
export function doskaRosta(ctx,board,x,y,w,h,g){igra=g;if(g==='lines')LINES_KONF.forEach((_,i)=>konfeta(i));doska(ctx,board,x,y,w,h)}
// один кадр повтора (или итога): фон, счёт, обе доски, подпись сайта
export function risovat(cv,k,chast){
  const ctx=cv.getContext('2d'),f=k||kadry.at(-1);if(!f)return;
  const g=ctx.createRadialGradient(SIDE/2,0,60,SIDE/2,0,SIDE);g.addColorStop(0,'#1a1030');g.addColorStop(1,'#020205');ctx.fillStyle=g;ctx.fillRect(0,0,SIDE,SIDE);
  ctx.textAlign='center';ctx.font='900 52px system-ui';ctx.fillStyle='#42ffb0';ctx.fillText(t('vsYou'),SIDE*.25,92);ctx.fillStyle='#ff6b8a';ctx.fillText(t('vsFly'),SIDE*.75,92);
  ctx.font='900 110px system-ui';ctx.fillStyle='#42ffb0';ctx.fillText(String(f.sy),SIDE*.25,210);ctx.fillStyle='#ff6b8a';ctx.fillText(String(f.sf),SIDE*.75,210);
  ctx.fillStyle='#9a8fb0';ctx.font='900 80px system-ui';ctx.fillText(':',SIDE/2,200);
  doska(ctx,f.you,40,260,SIDE/2-70,700);doska(ctx,f.fly,SIDE/2+30,260,SIDE/2-70,700);
  ctx.font='600 30px system-ui';ctx.fillStyle='#e9dcff';ctx.fillText(chast??'aka-gst.ru/muha',SIDE/2,1040)}
// проиграть ×6 на холсте; если запись — вернуть webm
export async function igrat(cv,{zapis=false}={}){
  cv.width=cv.height=SIDE;const stream=zapis&&cv.captureStream&&window.MediaRecorder?cv.captureStream(30):null;let rec,chunks=[];
  if(stream){try{rec=new MediaRecorder(stream,{mimeType:MediaRecorder.isTypeSupported('video/webm;codecs=vp9')?'video/webm;codecs=vp9':'video/webm'});rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);rec.start()}catch{rec=null}}
  const dlit=(kadry.at(-1)?.ms||0)/SKOROST+800,start=performance.now();
  await new Promise(res=>{const shag=()=>{const tt=(performance.now()-start)*SKOROST;let i=0;while(i+1<kadry.length&&kadry[i+1].ms<=tt)i++;
    risovat(cv,kadry[i],`${t('povtorX',SKOROST)} · aka-gst.ru/muha`);if(performance.now()-start<dlit)requestAnimationFrame(shag);else res()};shag()});
  risovat(cv);
  if(!rec)return null;await new Promise(r=>{rec.onstop=r;rec.stop()});return new Blob(chunks,{type:'video/webm'})}
export function kartinka(cv){cv.width=cv.height=SIDE;risovat(cv);return new Promise(r=>cv.toBlob(r,'image/png'))}
