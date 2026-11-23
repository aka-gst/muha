// Поединок на настоящих играх Сергея. Оба поля — его страницы во фреймах с ?fly (партия поединка не трогает
// его сохранение, рекорды и лидерборд). Слева ходишь ты; справа ходит мозг мухи (грибовидное тело MaleCNS):
// читает доску через крючок его игры, оценивает каждый законный ход и делает его тем же путём, что и игрок —
// в Линиях тапом (его анимация пути и сгорания), в Тетколоре клавишами ⟳ ◀ ▶ и броском, пока идёт его гравитация.
import {loadMB,newMBFly,flyStrength} from './mb-ui.mjs?v=6';import {t,lang,setLang,applyStatic,frameEnglish} from './i18n.mjs?v=2';import {FLY_MOVES,tieRandom,decideLines,decideTet} from './duel-core.mjs?v=1';import {canPlace} from './tet-sim.mjs';
const $=id=>document.getElementById(id),Q=new URLSearchParams(location.search),QUIET=Q.has('quiet')||Q.has('test');
const MATCH_MS=60000,KEY_MS=110,LINES_PAUSE_MS=350;
const S={seed:0,you:null,flyDone:false,sila:Q.get('sila')==='novorozhdennaya'?'novorozhdennaya':'obuchennaya',game:Q.get('game')==='tetcolor'?'tetcolor':'lines',state:'idle',t0:0,fly:null,timer:0,moves:0,flyMs:[],token:0};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const think=t=>{$('think').textContent=t};
const hookOf=f=>{try{return S.game==='lines'?f.contentWindow.__flyLines:f.contentWindow.__flyTetcolor}catch{return null}};
function srcFor(who){const base=S.game==='lines'?'/lines/':'/tetcolor/';const p=new URLSearchParams({fly:who,seed:String(S.seed)});if(who==='muha'||QUIET)p.set('quiet','1');if(lang()==='en')p.set('lang','en');if(Q.has('test'))p.set('test','1');return `${base}?${p}`}
// Его страница рисуется в «родном» размере и целиком уменьшается под ячейку: на ячейке ниже 600 или уже 360 —
// телефонный 390×780 (узкая) или 1000×700 (широкая); иначе — в натуральную величину.
function fit(f){const box=f.parentElement.getBoundingClientRect();let vw=box.width,vh=box.height;
  // широкая низкая ячейка: его страница высотой 560 и шириной по ячейке, но не уже 960 — уже 900 Тетколор считает себя телефоном лёжа
  // и закрывается «поверни телефон» (так было на Маке Сергея 1000×600 CSS-пикселей, 21.11)
  // Линиям в низкой широкой ячейке хватает 640 (так поле мухи на телефоне стоя крупнее и без пустой полосы снизу).
  // Тетколору и в обычной ячейке нужно не уже 880, иначе его стакан и панель режутся рамкой (1512×860, Тестер 21.11).
  const tet=S.game==='tetcolor';
  if(vh<600||vw<360){[vw,vh]=box.width/box.height<1?[390,Math.max(700,box.height*390/box.width)]:[Math.max(tet?960:640,box.width*560/box.height),560]}
  else if(tet&&vw<880){const m=880/vw;vw*=m;vh*=m}
  const k=Math.min(box.width/vw,box.height/vh);f.style.width=vw+'px';f.style.height=vh+'px';f.style.transform=k<1?`scale(${k})`:'';
  f.style.left=Math.max(0,(box.width-vw*k)/2)+'px';f.dataset.scale=k.toFixed(3)}
function fitFly(){fit($('fYou'));fit($('fFly'))}
async function waitHook(f,seed){for(let i=0;i<200;i++){const h=hookOf(f);if(h&&(seed===undefined||h.seed===seed))return h;await sleep(50)}throw new Error('no game hook')}
// ── Линии: доска из его игры → те же датчики, что при обучении → лучший ход его тапом ──
// ── Ход мухи: решение — общий duel-core.mjs (тот же, что считает её счёт на сервере); здесь только руки ──
async function linesLoop(tok){const f=$('fFly'),rand=tieRandom(S.seed);
  while(S.token===tok&&S.state!=='over'&&S.moves<FLY_MOVES.lines){const h=hookOf(f);if(!h){await sleep(100);continue}const st=h.state();
    if(st.gameOver)break;if(st.locked||!st.started){await sleep(60);continue}
    const t0=performance.now(),d=decideLines(S.fly,st,rand);if(!d)break;const ms=performance.now()-t0;S.flyMs.push(ms);flyThinks(t('thinkLines',d.n,Math.round(ms)));
    await h.move(d.from,d.to);S.moves++;await sleep(LINES_PAUSE_MS)}
  S.flyDone=true}
async function tetLoop(tok){const f=$('fFly'),rand=tieRandom(S.seed);let done=-1;
  while(S.token===tok&&S.state!=='over'&&S.moves<FLY_MOVES.tetcolor){const h=hookOf(f);if(!h){await sleep(100);continue}const st=h.state();
    if(st.gameOver)break;if(!st.running||st.resolving||st.pieces===done){await sleep(40);continue}
    const t0=performance.now(),d=decideTet(S.fly,st,rand);if(!d){await sleep(40);continue}const ms=performance.now()-t0;S.flyMs.push(ms);done=st.pieces;flyThinks(t('thinkTet',d.n,Math.round(ms)));
    // Показ поворотов и сдвигов — только если тяготение не уронит тройку раньше, чем она дойдёт до места
    // (у высокого стакана успевало: на странице партия кончалась раньше, чем у сервера — 21.11, новорождённая).
    if(showSafe(st,d)){for(let i=0;i<d.k;i++){hookOf(f).cycle();await sleep(KEY_MS)}
      for(let n=0;n<8;n++){const cur=hookOf(f).state();if(cur.pieces!==done||cur.piece.x===d.x)break;hookOf(f).move(Math.sign(d.x-cur.piece.x));await sleep(KEY_MS)}}
    // кладёт ровно туда, куда решила (так же считает сервер); на старой игре без placeAt — бросок
    if(hookOf(f).state().pieces===done){if(hookOf(f).placeAt)hookOf(f).placeAt(d.x,d.y,d.colors);else hookOf(f).hardDrop()}
    S.moves++;for(let w=0;w<60&&hookOf(f).state().pieces===done&&!hookOf(f).state().gameOver;w++)await sleep(25);await sleep(KEY_MS)}
  S.flyDone=true}
function showSafe(st,d){const p=st.piece,board=st.board,level=Math.floor(st.pieces/8)+1,every=Math.max(125,620-(level-1)*50);
  const ms=(d.k+Math.abs(d.x-p.x)+2)*KEY_MS,fall=Math.ceil(ms/every)+1;
  // самое мелкое место по пути: на сколько рядов тройка может опуститься в каждом столбце от текущей высоты
  let room=Infinity;for(let x=Math.min(p.x,d.x);x<=Math.max(p.x,d.x);x++){let y=p.y;while(canPlace(board,p,x,y+1))y++;room=Math.min(room,y-p.y)}
  return room>fall}
function flyThinks(x){if(S.you&&!S.flyDone)x=t('finishing',FLY_MOVES[S.game]-S.moves);think(x)}
// ── матч ──
const newSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]%4000000000;
function setGame(g){if(S.state==='playing')return;think(t('waiting'));setTimeout(showPad,0);S.game=g;S.seed=Q.has('seed')?Number(Q.get('seed'))>>>0:newSeed();document.body.dataset.game=g;$('gLines').setAttribute('aria-selected',String(g==='lines'));$('gTet').setAttribute('aria-selected',String(g==='tetcolor'));
  flyLine();$('fYou').src=srcFor('ty');$('fFly').src=srcFor('muha');S.fly=null;$('sYou').textContent='0';$('sFly').textContent='0';$('clock').textContent='1:00';S.state='idle';$('go').textContent=t('start');document.body.classList.remove('youdone')}
async function start(){if(S.state==='playing')return;$('go').disabled=true;$('go').textContent=t('wait');
  try{await loadMB();S.fly=newMBFly(S.game,{trained:S.sila==='obuchennaya'});
    // с обученной мухой — зерно у сервера-судьи (таблица); поля перезагружаются на его зерне
    Object.assign(S,{startId:null,sud:null,sudP:null,sudErr:'',topErr:''});
    if(S.sila==='obuchennaya'&&!Q.has('seed')){try{const st=await api('/muha/start',{igra:igraKey()});S.seed=st.zerno;S.startId=st.start;$('fYou').src=srcFor('ty');$('fFly').src=srcFor('muha')}catch(e){S.topErr=t('topDown',e.message)}}
    const [hy,hf]=await Promise.all([waitHook($('fYou'),S.seed),waitHook($('fFly'),S.seed)]);hy.start();hf.start()}
  catch(e){$('note').textContent=t('notStarted')+(e?.message||e);$('go').disabled=false;$('go').textContent=t('start');return}
  document.body.classList.add('playing');
  Object.assign(S,{state:'playing',t0:performance.now(),moves:0,flyMs:[],you:null,flyDone:false,token:S.token+1});$('go').disabled=false;$('go').textContent=t('giveUp');
  for(const b of [$('gLines'),$('gTet'),$('lang'),...silaBtns()])b.disabled=true;try{$('fYou').contentWindow.focus()}catch{}
  S.popytka=(S.popytka||0)+1;track('muha-start',{igra:S.game,sila:S.sila,popytka:S.popytka});
  tick();(S.game==='lines'?linesLoop:tetLoop)(S.token).catch(e=>{console.warn(e);S.flyDone=true;$('note').textContent=t('stumbled')+(e?.message||e)})}
function scores(){const a=hookOf($('fYou'))?.state(),b=hookOf($('fFly'))?.state();return {you:S.you?S.you.score:a?.score??0,fly:b?.score??0,youOver:!!S.you||!!a?.gameOver,flyOver:S.flyDone||!!b?.gameOver}}
// Твоя минута кончилась (или партия): дожидаемся, пока его игра закончит начатый ход, и фиксируем счёт и журнал.
async function youDone(){if(S.you)return;S.you={score:0,log:[]};document.body.classList.add('youdone');const h=hookOf($('fYou'));
  for(let w=0;w<80&&h;w++){const st=h.state();if(!st.locked&&!st.resolving)break;await sleep(50)}
  const st=h?.state();S.you={score:st?.score??0,log:h?.log?h.log():[],seed:h?.seed??null};
  if(S.startId)S.sudP=api('/muha/finish',{start:S.startId,log:S.you.log}).then(j=>{S.sud=j},e=>{S.sudErr=e.message})}
function tick(){if(S.state!=='playing')return;const s=scores(),left=Math.max(0,MATCH_MS-(performance.now()-S.t0));$('sYou').textContent=s.you;$('sFly').textContent=s.fly;
  const sec=Math.ceil(left/1000);$('clock').textContent=`${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`;
  if((left<=0||s.youOver)&&!S.you)youDone();
  if(S.you&&S.you.log&&s.flyOver)return finish(left<=0?'time':'both');S.timer=setTimeout(tick,200)}
function finish(reason){if(S.state!=='playing')return;S.state='over';document.body.classList.remove('playing');clearTimeout(S.timer);const s=scores();$('sYou').textContent=s.you;$('sFly').textContent=s.fly;
  for(const b of [$('gLines'),$('gTet'),$('lang'),...silaBtns()])b.disabled=false;$('go').textContent=t('start');
  const ms=S.flyMs.slice().sort((a,b)=>a-b),med=ms.length?ms[ms.length>>1]:0;
  $('verdict').textContent=verdict(s.you,s.fly);
  $('detail').textContent=t('detail',t(reason==='time'?'rTime':reason==='quit'?'rQuit':'rBoth'),s.you,s.fly,S.moves,Math.round(med));
  window.__duelReport={reason,...s,flyMoves:S.moves,thinkMedianMs:med,seed:S.seed,sila:S.sila,game:S.game,youLog:S.you?.log||[],flyLog:hookOf($('fFly'))?.log?.()||[],flyPieces:hookOf($('fFly'))?.state?.().pieces??null};$('end').showModal();
  track('muha-itog',{igra:S.game,sila:S.sila,ty:s.you,muha:s.fly,itog:s.you>s.fly?'pobeda':s.you===s.fly?'nichya':'porazhenie'});if(reason!=='quit')showTop();else $('top').hidden=true}
// ── Таблица поединка: облако игр (п.30б). Сервер — судья: выдал зерно, принимает журнал ходов и сам считает
// оба счёта; в таблицу — топ-5 по разнице «ты − муха» или победа над мухой. ?test — записи с меткой test: (п.30).
const API=(Q.get('oblako')||'/oblako')+'/api';
const igraKey=()=>(Q.has('test')?'test:':'')+S.game;
const track=(name,data)=>{try{window.umami&&window.umami.track(name,data)}catch{}};
async function api(path,body,ms=6000){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);
  try{const r=await fetch(API+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,signal:c.signal,cache:'no-store'});
    const j=await r.json().catch(()=>null);if(!r.ok)throw new Error(j&&j.message||('HTTP '+r.status));return j}
  catch(e){throw new Error(e.name==='AbortError'?t('noAnswer'):e.message)}finally{clearTimeout(t)}}
async function showTop(){$('top').hidden=false;$('topForm').hidden=true;$('topGame').textContent=t(S.game);$('topList').innerHTML='';
  const note=t=>{$('topNote').textContent=t};
  if(S.sila!=='obuchennaya'){note(t('topNewborn'));return loadTop()}
  if(!S.startId){note(t('topOff')+(S.topErr||t('topNA')));return loadTop()}
  note(t('judging'));try{await S.sudP}catch{}
  const j=S.sud;
  if(!j)note(t('rejected')+(S.sudErr||t('noAnswer')));
  else{$('verdict').textContent=verdict(j.ty,j.muha);
    $('sYou').textContent=j.ty;$('sFly').textContent=j.muha;
    if(j.mozhno){note(j.itog==='pobeda'?t('canWin',j.mesto):t('canTop',j.mesto));$('topForm').hidden=false}
    else note(t('cannot',j.ty,j.muha,j.mesto))}
  await loadTop()}
async function loadTop(mine){try{const f=encodeURIComponent(`igra="${igraKey()}"`),r=await api(`/collections/poedinki_muhi/records?perPage=10&sort=-raznost,sozdano&filter=${f}`);
  $('topList').innerHTML='';for(const it of r.items){const li=document.createElement('li');li.textContent=`${it.imya_pokaza||t('noName')} · ${it.ty} : ${it.muha} · ${it.raznost>0?'+':''}${it.raznost}`;if(it.id===mine)li.className='me';$('topList').append(li)}
  if(!r.items.length){const li=document.createElement('li');li.textContent=t('empty');$('topList').append(li)}}catch(e){const li=document.createElement('li');li.textContent=t('topFail')+e.message;$('topList').replaceChildren(li)}}
$('topForm').onsubmit=async e=>{e.preventDefault();$('topSend').disabled=true;
  try{const j=await api('/muha/imya',{start:S.startId,imya:$('topName').value});$('topForm').hidden=true;$('topNote').textContent=t('saved',j.mesto,!!j.imya);track('muha-top',{igra:S.game});await loadTop(j.id)}
  catch(err){$('topNote').textContent=t('notSaved')+err.message}finally{$('topSend').disabled=false}};
// Свои стрелки для Тетколора: сенсорный экран лёжа (в этой раскладке у его игры их нет). Жмут его же move/cycle/hardDrop.
// по высоте экрана, не по типу указателя: на телефоне лёжа (и в его эмуляции) указатель бывает «мышью» (Тестер 21.11, 844×390)
function showPad(){$('pad').hidden=!(S.game==='tetcolor'&&matchMedia('(min-aspect-ratio:1/1) and (max-height:520px)').matches)}
for(const b of $('pad').querySelectorAll('button'))b.onclick=()=>{const h=hookOf($('fYou'));if(!h||S.state!=='playing')return;const k=b.dataset.k;if(k==='left')h.move(-1);else if(k==='right')h.move(1);else if(k==='cycle')h.cycle();else h.hardDrop()};
// Сила мухи: строка над её полем — из её же мозга (сколько партий училась, медиана очков за минуту по замеру).
function silaBtns(){return [...document.querySelectorAll('.sila button')]}
async function flyLine(){const el=$('flyLine');try{const d=await loadMB(),st=flyStrength(S.game,S.sila);
  el.innerHTML=st.trainGames?t('flyTrained',st.trainGames,st.median):t('flyNewborn',st.median)}
  catch(e){el.textContent=t('flyBroken')+(e?.message||e)}}
for(const b of silaBtns())b.onclick=()=>{if(S.state==='playing')return;S.sila=b.dataset.s;for(const x of silaBtns())x.setAttribute('aria-checked',String(x===b));setGame(S.game)};
for(const x of silaBtns())x.setAttribute('aria-checked',String(x.dataset.s===S.sila));
$('gLines').onclick=()=>setGame('lines');$('gTet').onclick=()=>setGame('tetcolor');
$('go').onclick=()=>S.state==='playing'?(confirm(t('confirmGiveUp'))&&(S.you=S.you||{score:scores().you,log:null},finish('quit'))):start();
$('again').onclick=()=>{$('end').close();setGame(S.game)};$('close').onclick=()=>$('end').close();
$('home').onclick=e=>{if(S.state==='playing'&&!confirm(t('confirmLeave')))e.preventDefault()};
// Язык: RU/EN в шапке; поля перезагружаются (его игры по-английски — подменой строк в рамке).
$('lang').onclick=()=>{if(S.state==='playing')return;setLang(lang()==='en'?'ru':'en');setGame(S.game)};
for(const f of [$('fYou'),$('fFly')])f.addEventListener('load',()=>{if(lang()==='en')frameEnglish(f.contentWindow)});
// В рамке мухи её кнопки не нажимаются (рамка не кликается) — и не рисуются: Тестер 21.11 «нарисованы её кнопки и ПАУЗА».
// Его стиль не меняется: правило кладёт страница поединка внутрь рамки мухи, видимость — hidden, раскладка та же.
// В твоей рамке — то же для его меню (Сергей 23.11 «Да, прячь»): НОВАЯ ИГРА, ЗВУК, МУЗЫКА, ОТКАТ, КАК ИГРАТЬ, ПАУЗА, ⇄.
// Стрелки Тетколора (.touch) остаются: без них на телефоне не сыграть. Только в поединке — сами игры не правятся (п.15).
const SKRYT={fFly:'.touch,.keyboard,.swipe-hint,.panel.controls button,.music,.sidebar-bottom .action',
  fYou:'.action,.panel.controls button,.music,.swap-keys,.sidebar-bottom .action'};
for(const id in SKRYT)$(id).addEventListener('load',()=>{try{const d=$(id).contentDocument,st=d.createElement('style');
  st.textContent=SKRYT[id]+'{visibility:hidden!important}';d.head.append(st)}catch{}});
const verdict=(y,f)=>y>f?t('youWin',y-f):f>y?t('flyWins',f-y):t('draw');
setLang(lang());addEventListener('resize',()=>{fitFly();showPad()});setGame(S.game);setTimeout(fitFly,0);
window.__duel={state:()=>({...S,fly:!!S.fly,...scores()}),start,setGame,setSila:s=>silaBtns().find(b=>b.dataset.s===s)?.click()};
