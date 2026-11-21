// Поединок на настоящих играх Сергея. Оба поля — его страницы во фреймах с ?fly (партия поединка не трогает
// его сохранение, рекорды и лидерборд). Слева ходишь ты; справа ходит мозг мухи (грибовидное тело MaleCNS):
// читает доску через крючок его игры, оценивает каждый законный ход и делает его тем же путём, что и игрок —
// в Линиях тапом (его анимация пути и сгорания), в Тетколоре клавишами ⟳ ◀ ▶ и броском, пока идёт его гравитация.
import {loadMB,newMBFly,flyStrength} from './mb-ui.mjs?v=6';import {TET,LINES} from './mb-noses.mjs?v=2';import {canPlace} from './tet-sim.mjs';
const $=id=>document.getElementById(id),Q=new URLSearchParams(location.search),QUIET=Q.has('quiet')||Q.has('test');
const MATCH_MS=60000,KEY_MS=110,LINES_PAUSE_MS=350;
const S={sila:Q.get('sila')==='novorozhdennaya'?'novorozhdennaya':'obuchennaya',game:Q.get('game')==='tetcolor'?'tetcolor':'lines',state:'idle',t0:0,fly:null,timer:0,moves:0,flyMs:[],token:0};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const plural=(n,a,b,c)=>{const m=n%10,h=n%100;return m===1&&h!==11?a:m>=2&&m<=4&&(h<12||h>14)?b:c};
const think=t=>{$('think').textContent=t};
const hookOf=f=>{try{return S.game==='lines'?f.contentWindow.__flyLines:f.contentWindow.__flyTetcolor}catch{return null}};
function srcFor(who){const base=S.game==='lines'?'/lines/':'/tetcolor/';const p=new URLSearchParams({fly:who});if(who==='muha'||QUIET)p.set('quiet','1');if(Q.has('test'))p.set('test','1');return `${base}?${p}`}
// Его страница рисуется в «родном» размере и целиком уменьшается под ячейку: на ячейке ниже 600 или уже 360 —
// телефонный 390×780 (узкая) или 1000×700 (широкая); иначе — в натуральную величину.
function fit(f){const box=f.parentElement.getBoundingClientRect();let vw=box.width,vh=box.height;
  // широкая низкая ячейка: его страница высотой 560 и шириной по ячейке, но не уже 960 — уже 900 Тетколор считает себя телефоном лёжа
  // и закрывается «поверни телефон» (так было на Маке Сергея 1000×600 CSS-пикселей, 21.11)
  if(vh<600||vw<360){[vw,vh]=box.width/box.height<1?[390,Math.max(640,box.height*390/box.width)]:[Math.max(960,box.width*560/box.height),560]}
  const k=Math.min(box.width/vw,box.height/vh);f.style.width=vw+'px';f.style.height=vh+'px';f.style.transform=k<1?`scale(${k})`:'';
  f.style.left=Math.max(0,(box.width-vw*k)/2)+'px';f.dataset.scale=k.toFixed(3)}
function fitFly(){fit($('fYou'));fit($('fFly'))}
async function waitHook(f){for(let i=0;i<200;i++){const h=hookOf(f);if(h)return h;await sleep(50)}throw new Error('крючок игры не появился')}
// ── Линии: доска из его игры → те же датчики, что при обучении → лучший ход его тапом ──
function linesView(st){return {snapshot:()=>({ready:true,board:st.board,nextColors:st.nextColors,score:st.score,turns:st.turns,lines:st.lines,started:st.started,gameOver:st.gameOver,locked:st.locked,free:st.board.flat().filter(v=>v===null).length,wildLeft:st.wildLife?st.wildLife-(st.turns-st.wildBorn):0})}}
function best(opts){let b=-Infinity,ix=[];opts.forEach((o,i)=>{const v=S.fly.value(S.fly.code(o.channels));if(v>b+1e-12){b=v;ix=[i]}else if(Math.abs(v-b)<=1e-12)ix.push(i)});return opts[ix[Math.floor(Math.random()*ix.length)]]}
async function linesLoop(tok){const f=$('fFly');
  while(S.state==='playing'&&S.token===tok){const h=hookOf(f);if(!h){await sleep(100);continue}const st=h.state();
    if(st.gameOver)break;if(st.locked||!st.started){await sleep(60);continue}
    const t0=performance.now(),opts=LINES.options(linesView(st));if(!opts.length)break;const o=best(opts),ms=performance.now()-t0;S.flyMs.push(ms);think(`оценила ${opts.length} ${plural(opts.length,'ход','хода','ходов')} за ${Math.round(ms)} мс — берёт лучший по своей памяти`);
    await h.move(o.action.payload.from,o.action.payload.to);S.moves++;await sleep(LINES_PAUSE_MS)}}
// ── Тетколор: новая тройка → столбец и поворот цветов по мозгу мухи → ⟳ ◀ ▶ в темпе человека → бросок ──
function tetView(st){const board=st.board;return {snapshot:()=>({board,piece:st.piece,score:st.score,pieces:st.pieces,gameOver:st.gameOver}),
  reachable:p=>{const out=[p.x];for(const d of[-1,1]){let x=p.x;while(canPlace(board,p,x+d,p.y)){x+=d;out.push(x)}}return out.sort((a,b)=>a-b)},
  dropY:(p,x)=>{let y=p.y;if(!canPlace(board,p,x,y))return null;while(canPlace(board,p,x,y+1))y++;return y}}}
async function tetLoop(tok){const f=$('fFly');let done=-1;
  while(S.state==='playing'&&S.token===tok){const h=hookOf(f);if(!h){await sleep(100);continue}const st=h.state();
    if(st.gameOver)break;if(!st.running||st.resolving||st.pieces===done){await sleep(40);continue}
    const t0=performance.now(),opts=TET.options(tetView(st));if(!opts.length){await sleep(40);continue}const o=best(opts),ms=performance.now()-t0;S.flyMs.push(ms);done=st.pieces;think(`оценила ${opts.length} ${plural(opts.length,'постановку','постановки','постановок')} за ${Math.round(ms)} мс — ставит лучшую по своей памяти`);
    const {x,k}=o.action.payload;for(let i=0;i<k;i++){hookOf(f).cycle();await sleep(KEY_MS)}
    for(let n=0;n<8;n++){const cur=hookOf(f).state();if(cur.pieces!==done||cur.piece.x===x)break;hookOf(f).move(Math.sign(x-cur.piece.x));await sleep(KEY_MS)}
    if(hookOf(f).state().pieces===done)hookOf(f).hardDrop();S.moves++;await sleep(KEY_MS)}}
// ── матч ──
function setGame(g){if(S.state==='playing')return;think('ждёт старта');setTimeout(showPad,0);S.game=g;document.body.dataset.game=g;$('gLines').setAttribute('aria-selected',String(g==='lines'));$('gTet').setAttribute('aria-selected',String(g==='tetcolor'));
  flyLine();$('fYou').src=srcFor('ty');$('fFly').src=srcFor('muha');S.fly=null;$('sYou').textContent='0';$('sFly').textContent='0';$('clock').textContent='1:00';S.state='idle';$('go').textContent='СТАРТ'}
async function start(){if(S.state==='playing')return;$('go').disabled=true;$('go').textContent='ЖДУ…';
  try{await loadMB();S.fly=newMBFly(S.game,{trained:S.sila==='obuchennaya'});const [hy,hf]=await Promise.all([waitHook($('fYou')),waitHook($('fFly'))]);hy.start();hf.start()}
  catch(e){$('note').textContent='Поединок не начался: '+(e?.message||e);$('go').disabled=false;$('go').textContent='СТАРТ';return}
  document.body.classList.add('playing');
  Object.assign(S,{state:'playing',t0:performance.now(),moves:0,flyMs:[],token:S.token+1});$('go').disabled=false;$('go').textContent='СДАТЬСЯ';
  for(const b of [$('gLines'),$('gTet'),...silaBtns()])b.disabled=true;try{$('fYou').contentWindow.focus()}catch{}
  tick();(S.game==='lines'?linesLoop:tetLoop)(S.token).catch(e=>{console.warn(e);$('note').textContent='Муха споткнулась: '+(e?.message||e)})}
function scores(){const a=hookOf($('fYou'))?.state(),b=hookOf($('fFly'))?.state();return {you:a?.score??0,fly:b?.score??0,youOver:!!a?.gameOver,flyOver:!!b?.gameOver}}
function tick(){if(S.state!=='playing')return;const s=scores(),left=Math.max(0,MATCH_MS-(performance.now()-S.t0));$('sYou').textContent=s.you;$('sFly').textContent=s.fly;
  const sec=Math.ceil(left/1000);$('clock').textContent=`${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`;
  if(left<=0||(s.youOver&&s.flyOver))return finish(left<=0?'time':'both');S.timer=setTimeout(tick,200)}
function finish(reason){if(S.state!=='playing')return;S.state='over';document.body.classList.remove('playing');clearTimeout(S.timer);const s=scores();$('sYou').textContent=s.you;$('sFly').textContent=s.fly;
  for(const b of [$('gLines'),$('gTet'),...silaBtns()])b.disabled=false;$('go').textContent='СТАРТ';
  const ms=S.flyMs.slice().sort((a,b)=>a-b),med=ms.length?ms[ms.length>>1]:0;
  $('verdict').textContent=s.you>s.fly?`Ты сильнее мухи на ${s.you-s.fly}`:s.fly>s.you?`Муха сильнее на ${s.fly-s.you}`:'Ничья';
  $('detail').textContent=`${reason==='time'?'Минута вышла':reason==='quit'?'Ты сдался':'Обе партии окончены'}: ты ${s.you}, муха ${s.fly}. Ходов мухи: ${S.moves}, думала над ходом ${Math.round(med)} мс.`;
  window.__duelReport={reason,...s,flyMoves:S.moves,thinkMedianMs:med};$('end').showModal()}
// Свои стрелки для Тетколора: сенсорный экран лёжа (в этой раскладке у его игры их нет). Жмут его же move/cycle/hardDrop.
function showPad(){$('pad').hidden=!(S.game==='tetcolor'&&matchMedia('(pointer:coarse)').matches&&matchMedia('(min-aspect-ratio:1/1)').matches)}
for(const b of $('pad').querySelectorAll('button'))b.onclick=()=>{const h=hookOf($('fYou'));if(!h||S.state!=='playing')return;const k=b.dataset.k;if(k==='left')h.move(-1);else if(k==='right')h.move(1);else if(k==='cycle')h.cycle();else h.hardDrop()};
// Сила мухи: строка над её полем — из её же мозга (сколько партий училась, медиана очков за минуту по замеру).
function silaBtns(){return [...document.querySelectorAll('.sila button')]}
const fmt=n=>Math.round(n).toLocaleString('ru-RU');
async function flyLine(){const el=$('flyLine');try{const d=await loadMB(),st=flyStrength(S.game,S.sila);
  el.innerHTML=st.trainGames?`Муха · <b>обучена ${fmt(st.trainGames)} ${plural(st.trainGames,'партию','партии','партий')}</b> · обычно ${fmt(st.median)} ${plural(Math.round(st.median),'очко','очка','очков')} за минуту`
    :`Муха · <b>новорождённая: не обучена, играет с нуля</b> · обычно ${fmt(st.median)} ${plural(Math.round(st.median),'очко','очка','очков')} за минуту`}
  catch(e){el.textContent='Муха · мозг не загрузился: '+(e?.message||e)}}
for(const b of silaBtns())b.onclick=()=>{if(S.state==='playing')return;S.sila=b.dataset.s;for(const x of silaBtns())x.setAttribute('aria-checked',String(x===b));setGame(S.game)};
for(const x of silaBtns())x.setAttribute('aria-checked',String(x.dataset.s===S.sila));
$('gLines').onclick=()=>setGame('lines');$('gTet').onclick=()=>setGame('tetcolor');
$('go').onclick=()=>S.state==='playing'?(confirm('Сдаться? Партия ещё идёт.')&&finish('quit')):start();
$('again').onclick=()=>{$('end').close();setGame(S.game)};$('close').onclick=()=>$('end').close();
$('home').onclick=e=>{if(S.state==='playing'&&!confirm('Уйти на сайт? Поединок ещё идёт — он пропадёт.'))e.preventDefault()};
// «← Назад»: туда, откуда пришёл, если это наш сайт; иначе на главную.
$('back').onclick=e=>{if(S.state==='playing'&&!confirm('Уйти? Поединок ещё идёт — он пропадёт.')){e.preventDefault();return}let same=false;try{same=!!document.referrer&&new URL(document.referrer).origin===location.origin}catch{}if(same&&history.length>1){e.preventDefault();history.back()}};
addEventListener('resize',()=>{fitFly();showPad()});setGame(S.game);setTimeout(fitFly,0);
window.__duel={state:()=>({...S,fly:!!S.fly,...scores()}),start,setGame,setSila:s=>silaBtns().find(b=>b.dataset.s===s)?.click()};
