// Поединок на настоящих играх Сергея. Оба поля — его страницы во фреймах с ?fly (партия поединка не трогает
// его сохранение, рекорды и лидерборд). Слева ходишь ты; справа ходит мозг мухи (грибовидное тело MaleCNS):
// читает доску через крючок его игры, оценивает каждый законный ход и делает его тем же путём, что и игрок —
// в Линиях тапом (его анимация пути и сгорания), в Тетколоре клавишами ⟳ ◀ ▶ и броском, пока идёт его гравитация.
import {loadMB,newMBFly,flyStrength} from './mb-ui.mjs?v=6';import {t,lang,setLang,applyStatic,frameEnglish} from './i18n.mjs?v=11';import {FLY_MOVES,tieRandom,decideLines,decideTet} from './duel-core.mjs?v=2';import {canPlace} from './tet-sim.mjs';import {previews,silaTexts,startTop,morgat,moiItog} from './start.mjs?v=7';import {zapisat,otkryta} from './lichnoe.mjs?v=2';import {mysliLines,mysliTet} from './mysli.mjs?v=1';
const $=id=>document.getElementById(id),Q=new URLSearchParams(location.search),QUIET=Q.has('quiet')||Q.has('test');
const MATCH_MS=60000,KEY_MS=110,LINES_PAUSE_MS=350;
const SILA_URL=['novorozhdennaya','obuchennaya'].includes(Q.get('sila'))?Q.get('sila'):null;
const S={seed:0,you:null,flyDone:false,sila:SILA_URL||'novorozhdennaya',game:Q.get('game')==='tetcolor'?'tetcolor':'lines',state:'idle',t0:0,fly:null,timer:0,moves:0,flyMs:[],token:0};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const think=t=>{$('think').textContent=t};
const hookOf=f=>{try{return S.game==='lines'?f.contentWindow.__flyLines:f.contentWindow.__flyTetcolor}catch{return null}};
function srcFor(who){const base=S.game==='lines'?'/lines/':'/tetcolor/';const p=new URLSearchParams({fly:who,seed:String(S.seed)});if(who==='muha'||QUIET)p.set('quiet','1');if(lang()==='en')p.set('lang','en');if(Q.has('test'))p.set('test','1');return `${base}?${p}`}
// Рамка под доску (Рот 23.11, кадры v5): от его страницы в ячейке видна только часть «доска + счёт + следующие»
// (у тебя в Тетколоре на телефоне — и стрелки), увеличенная до ячейки. Его страница рисуется в одном из проверенных
// размеров — берётся тот, где эта часть целиком в странице и доска на экране крупнее. Логотип, строка сообщений,
// рекорды и кнопки спрятаны (SKRYT ниже), сама игра не правится (п.15).
const VID={lines:{razmery:[[390,700],[640,560],[860,780]],doska:'#board',chast:['#board','.sidebar-top .meter','.sidebar-top .preview']},
  tetcolor:{razmery:[[390,780],[960,560],[880,800]],doska:'.well',pole:6,chast:['.well','.panel.stats','.panel.controls .eyebrow','.panel.controls .preview']}};
const nuzhnyStrelki=()=>S.game==='tetcolor'&&matchMedia('(pointer:coarse)').matches&&!matchMedia('(min-aspect-ratio:1/1) and (max-height:520px)').matches;
const frameReady=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,40))));
function chastOf(f,vw,vh){try{const d=f.contentDocument,w=d.defaultView,V=VID[S.game],bd=d.querySelector(V.doska);if(!bd||bd.matches('.quake,.quake-b'))return null;
  let l=1e9,t=1e9,r=-1e9,b=-1e9;
  for(const sel of [...V.chast,...(f.id==='fYou'?['.touch']:[])])for(const e of d.querySelectorAll(sel)){const st=w.getComputedStyle(e),q=e.getBoundingClientRect();
    if(st.display==='none'||st.visibility==='hidden'||q.width<2||q.height<2)continue;l=Math.min(l,q.left);t=Math.min(t,q.top);r=Math.max(r,q.right);b=Math.max(b,q.bottom)}
  // поле вокруг: в Тетколоре стакан при сжигании трясётся (его .quake, до ±9 px с поворотом) — тряска (сила 1–2) остаётся в рамке
  const tch=d.querySelector('.touch'),strelki=!!tch&&w.getComputedStyle(tch).display!=='none'&&tch.getBoundingClientRect().height>10;
  if(r<l)return null;const celikom=l>=-.5&&t>=-.5&&r<=vw+.5&&b<=vh+.5,P=V.pole||0;l-=P;t-=P;r+=P;b+=P;return {l,t,w:r-l,h:b-t,doska:bd.getBoundingClientRect().width,celikom,strelki}}catch{return null}}
async function fit(f){f.dataset.fitting='1';try{await fitInner(f)}finally{delete f.dataset.fitting}}
async function fitInner(f){const tok=f.dataset.fitTok=String(+(f.dataset.fitTok||0)+1),box=f.parentElement.getBoundingClientRect(),W=box.width-4,H=box.height-4;if(W<10||H<10)return;
  let best=null;
  for(const [vw,vh] of VID[S.game].razmery){f.style.width=vw+'px';f.style.height=vh+'px';await frameReady();if(f.dataset.fitTok!==tok)return;
    const c=chastOf(f,vw,vh);if(!c||!c.celikom)continue;
    // твоё поле на сенсорном экране: размер годится, только если в нём видны его стрелки (лёжа на низком экране — наши, #pad)
    if(f.id==='fYou'&&nuzhnyStrelki()&&!c.strelki)continue;const k=Math.min(W/c.w,H/c.h,3),pusto=Math.max(0,H-c.h*k)/H;
    // крупнее доска; при равенстве (±5%) — меньше пустоты сверху-снизу
    const cand={vw,vh,c,k,doska:c.doska*k,pusto};if(!best||cand.doska>best.doska*1.05||(cand.doska>best.doska*.95&&cand.pusto<best.pusto))best=cand}
  if(!best){const [vw,vh]=VID[S.game].razmery.at(-1),k=Math.min(W/vw,H/vh);best={vw,vh,k,c:{l:0,t:0,w:vw,h:vh}}}
  const {vw,vh,c}=best;f.style.width=vw+'px';f.style.height=vh+'px';f.style.left='0px';f.style.top='0px';f.dataset.razmer=vw+'x'+vh;navesti(f,c)}
// Навести ячейку на часть страницы; во время партии — заново, если его раскладка сдвинулась (перевод, «УРОВЕНЬ 3!»).
function navesti(f,c){const box=f.parentElement.getBoundingClientRect(),W=box.width-4,H=box.height-4,k=Math.min(W/c.w,H/c.h,3);
  f.style.transform=`translate(${2+(W-c.w*k)/2-c.l*k}px,${2+(H-c.h*k)/2-c.t*k}px) scale(${k})`;f.dataset.scale=k.toFixed(3);f.dataset.chast=[c.l,c.t,c.w,c.h].map(Math.round).join()}
function podpravit(){for(const f of [$('fYou'),$('fFly')]){const [vw,vh]=(f.dataset.razmer||'').split('x').map(Number);if(!vw||f.dataset.fitting)continue;const c=chastOf(f,vw,vh);
  if(!c)continue;if(!c.celikom){f.dataset.vylez=String(+(f.dataset.vylez||0)+1);if(+f.dataset.vylez>=3){f.dataset.vylez='0';fitSoon()}continue}f.dataset.vylez='0';if([c.l,c.t,c.w,c.h].map(Math.round).join()!==f.dataset.chast)navesti(f,c)}}
function fitFly(){return Promise.all([fit($('fYou')),fit($('fFly'))])}
let fitT=0;const fitSoon=()=>{clearTimeout(fitT);fitT=setTimeout(fitFly,150)};
async function waitHook(f,seed){for(let i=0;i<200;i++){const h=hookOf(f);if(h&&(seed===undefined||h.seed===seed))return h;await sleep(50)}throw new Error('no game hook')}
// ── Линии: доска из его игры → те же датчики, что при обучении → лучший ход его тапом ──
// ── Ход мухи: решение — общий duel-core.mjs (тот же, что считает её счёт на сервере); здесь только руки ──
async function linesLoop(tok){const f=$('fFly'),rand=tieRandom(S.seed);
  while(S.token===tok&&S.state!=='over'&&S.moves<FLY_MOVES.lines){const h=hookOf(f);if(!h){await sleep(100);continue}const st=h.state();
    if(st.gameOver)break;if(st.locked||!st.started){await sleep(60);continue}
    const t0=performance.now(),d=decideLines(S.fly,st,rand);if(!d)break;const ms=performance.now()-t0;S.flyMs.push(ms);flyThinks(mysliLines(d));
    await h.move(d.from,d.to);S.moves++;await sleep(LINES_PAUSE_MS)}
  S.flyDone=true}
async function tetLoop(tok){const f=$('fFly'),rand=tieRandom(S.seed);let done=-1;
  while(S.token===tok&&S.state!=='over'&&S.moves<FLY_MOVES.tetcolor){const h=hookOf(f);if(!h){await sleep(100);continue}const st=h.state();
    if(st.gameOver)break;if(!st.running||st.resolving||st.pieces===done){await sleep(40);continue}
    const t0=performance.now(),d=decideTet(S.fly,st,rand);if(!d){await sleep(40);continue}const ms=performance.now()-t0;S.flyMs.push(ms);done=st.pieces;flyThinks(mysliTet(d));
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
// Вызов друга (разбор Fable 27.11, п.5): ?zerno=…&ty=… — тот же расклад и счёт того, кто вызвал. Первая партия — на этом раскладе.
// «Тот же расклад» в окне итога — реванш на своём зерне. S.zadano — зерно следующего старта (сервер даёт его, если оно в пуле).
const VYZOV=(()=>{const z=Number(Q.get('zerno')),ty=Number(Q.get('ty'));return Q.has('zerno')&&Number.isInteger(z)&&z>=0?{zerno:z,ty:Number.isFinite(ty)?ty:null}:null})();
S.vyzov=VYZOV;S.zadano=VYZOV?VYZOV.zerno:null;
function setGame(g){if(S.state==='playing')return;if(S.game!==g){S.zadano=null;S.vyzov=null} // вызов — только на его игре
  think(t('waiting'));setTimeout(showPad,0);S.game=g;S.seed=Q.has('seed')?Number(Q.get('seed'))>>>0:S.zadano??newSeed();vyzovStroka();document.body.dataset.game=g;$('gLines').setAttribute('aria-selected',String(g==='lines'));$('gTet').setAttribute('aria-selected',String(g==='tetcolor'));
  flyLine();$('fYou').src=srcFor('ty');$('fFly').src=srcFor('muha');S.fly=null;$('sYou').textContent='0';$('sFly').textContent='0';$('clock').textContent='1:00';S.state='idle';$('go').textContent=t('start');document.body.classList.remove('youdone','over');
  $('play').disabled=false;$('play').textContent=t('play');previews();const zamok=lestnica();silaTexts(g,zamok);moiItog(g,S.sila);startTop(g,api,topFilter,S.sila,S.den?segodnya():'')}
async function start(){if(S.state==='playing')return;$('go').disabled=true;$('go').textContent=t('wait');$('play').disabled=true;$('play').textContent=t('wait');
  try{await loadMB();S.fly=newMBFly(S.game,{trained:S.sila==='obuchennaya'});
    // с обученной мухой — зерно у сервера-судьи (таблица); поля перезагружаются на его зерне
    Object.assign(S,{startId:null,sud:null,sudP:null,sudErr:'',topErr:''});
    if(S.sila==='obuchennaya'&&!Q.has('seed')){try{const st=await api('/muha/start',{igra:igraKey(),...(S.den?{den:true}:S.zadano!=null?{zerno:S.zadano}:{})});S.seed=st.zerno;S.startId=st.start;$('fYou').src=srcFor('ty');$('fFly').src=srcFor('muha')}catch(e){S.topErr=t('topDown',e.message)}}
    const [hy,hf]=await Promise.all([waitHook($('fYou'),S.seed),waitHook($('fFly'),S.seed)]);hy.start();hf.start()}
  catch(e){$('note').textContent=$('startHint').textContent=t('notStarted')+(e?.message||e);$('go').disabled=false;$('go').textContent=t('start');$('play').disabled=false;$('play').textContent=t('play');return}
  await fitFly(); // партия уже идёт в рамках — подогнать под её раскладку, пока шторки закрыты
  S.zadano=null;document.body.classList.add('playing');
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
function tick(){if(S.state!=='playing')return;podpravit();const s=scores(),left=Math.max(0,MATCH_MS-(performance.now()-S.t0));$('sYou').textContent=s.you;$('sFly').textContent=s.fly;
  const sec=Math.ceil(left/1000);$('clock').textContent=`${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`;
  if((left<=0||s.youOver)&&!S.you)youDone();
  if(S.you&&S.you.log&&s.flyOver)return finish(left<=0?'time':'both');S.timer=setTimeout(tick,200)}
function finish(reason){if(S.state!=='playing')return;S.state='over';document.body.classList.remove('playing');clearTimeout(S.timer);const s=scores();$('sYou').textContent=s.you;$('sFly').textContent=s.fly;
  for(const b of [$('gLines'),$('gTet'),$('lang'),...silaBtns()])b.disabled=false;$('go').textContent=t('start');
  const ms=S.flyMs.slice().sort((a,b)=>a-b),med=ms.length?ms[ms.length>>1]:0;
  S.sdalsya=reason==='quit';const bylaZaperta=!otkryta(S.game);S.lich=zapisat(S.game,S.sila,s.you,s.fly);S.otkryla=bylaZaperta&&otkryta(S.game);itog(s.you,s.fly);document.body.classList.remove('youdone');document.body.classList.add('over');
  $('detail').textContent=t(reason==='time'?'rTime':reason==='quit'?'rQuit':'rBoth');
  window.__duelReport={reason,...s,flyMoves:S.moves,thinkMedianMs:med,seed:S.seed,sila:S.sila,game:S.game,youLog:S.you?.log||[],flyLog:hookOf($('fFly'))?.log?.()||[],flyPieces:hookOf($('fFly'))?.state?.().pieces??null};$('end').showModal();
  track('muha-itog',{igra:S.game,sila:S.sila,ty:s.you,muha:s.fly,itog:s.you>s.fly?'pobeda':s.you===s.fly?'nichya':'porazhenie'});if(reason!=='quit')showTop();else $('top').hidden=true}
// ── Таблица поединка: облако игр (п.30б). Сервер — судья: выдал зерно, принимает журнал ходов и сам считает
// оба счёта; в таблицу — только победа над мухой (разница > 0), порядок по разнице «ты − муха». ?test — записи с меткой test: (п.30).
const API=(Q.get('oblako')||'/oblako')+'/api';
const igraKey=()=>(Q.has('test')?'test:':'')+S.game;
// Дуэль дня («Добавить», разбор Fable 27.11): один расклад на всех до полуночи по Москве, обученная муха, своя таблица (den у записи).
const segodnya=()=>new Date(Date.now()+3*3600000).toISOString().slice(0,10);
const topFilter=()=>`igra="${igraKey()}" && den="${S.den?segodnya():''}"`;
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
  else{itog(j.ty,j.muha);
    $('sYou').textContent=j.ty;$('sFly').textContent=j.muha;
    if(j.mozhno){note(t('canWin',j.mesto));$('topForm').hidden=false}
    else note(t('cannot',j.ty,j.muha,j.mesto))}
  await loadTop()}
async function loadTop(mine){try{const f=encodeURIComponent(topFilter()),r=await api(`/collections/poedinki_muhi/records?perPage=10&sort=-raznost,sozdano&filter=${f}`);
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
// Лестница (разбор Fable 27.11, п.3): ступень 1 — новорождённая; обученная заперта, пока не обыграешь новорождённую в этой игре.
// Ссылка с ?sila=obuchennaya (вызов друга) замок обходит. Возвращает true, если обученная заперта.
function lestnica(){if(S.den)S.sila='obuchennaya';const zamok=!S.den&&SILA_URL!=='obuchennaya'&&!otkryta(S.game),b=silaBtns().find(x=>x.dataset.s==='obuchennaya');
  b.classList.toggle('zamok',zamok);b.setAttribute('aria-disabled',String(zamok));if(zamok&&S.sila==='obuchennaya')S.sila='novorozhdennaya';
  for(const x of silaBtns())x.setAttribute('aria-checked',String(x.dataset.s===S.sila));return zamok}
for(const b of silaBtns())b.onclick=()=>{if(S.state==='playing')return;
  if(b.classList.contains('zamok')){$('startHint').textContent=t('zamokHint');b.classList.remove('tryas');void b.offsetWidth;b.classList.add('tryas');return}
  if(S.den&&b.dataset.s!=='obuchennaya'){S.den=false;$('tVse').setAttribute('aria-selected','true');$('tDen').setAttribute('aria-selected','false')}
  S.sila=b.dataset.s;for(const x of silaBtns())x.setAttribute('aria-checked',String(x===b));setGame(S.game)};
for(const x of silaBtns())x.setAttribute('aria-checked',String(x.dataset.s===S.sila));
$('gLines').onclick=()=>setGame('lines');$('gTet').onclick=()=>setGame('tetcolor');
$('play').onclick=()=>start();
$('go').onclick=()=>S.state==='playing'?(confirm(t('confirmGiveUp'))&&(S.you=S.you||{score:scores().you,log:null},finish('quit'))):start();
// Окно итога закрыто любым путём (Закрыть, Esc) → новый расклад и рабочая ИГРАТЬ (раньше висело «ЖДУ…» навсегда — разбор Fable 27.11).
// «Ещё раз» — реванш в одно нажатие: закрыть, новый расклад и сразу старт.
let revansh=false;
function vyzovStroka(){const el=$('vyzovTxt');el.hidden=!S.vyzov&&!S.den;el.textContent=S.vyzov?(S.vyzov.ty!=null?t('vyzovBanner',S.vyzov.ty):t('vyzovBannerBez')):S.den?t('denBanner'):''}
for(const [id,d] of [['tVse',false],['tDen',true]])$(id).onclick=()=>{if(S.state==='playing')return;S.den=d;$('tVse').setAttribute('aria-selected',String(!d));$('tDen').setAttribute('aria-selected',String(d));setGame(S.game)};
// Вызвать друга: ссылка на этот расклад с твоим счётом; «Поделиться» на телефоне, иначе — в буфер обмена.
$('drug').onclick=async()=>{const y=+$('itY').textContent,u=new URL(location.pathname,location.origin);
  for(const [k,v] of [['game',S.game],['sila',S.sila],['zerno',S.seed],['ty',y]])u.searchParams.set(k,v);if(Q.has('test'))u.searchParams.set('test','1');
  const txt=t('drugTekst',y);track('muha-vyzov',{igra:S.game});
  try{if(navigator.share&&matchMedia('(pointer:coarse)').matches){await navigator.share({title:document.title,text:txt,url:u.href});return}}catch{}
  try{await navigator.clipboard.writeText(txt+' '+u.href);$('drug').textContent=t('drugSkopir')}catch{prompt(t('drug'),u.href)}};
$('tot').onclick=()=>{S.zadano=S.seed;revansh=true;$('end').close()};
$('end').addEventListener('close',()=>{if(S.state!=='over')return;S.vyzov=null;$('drug').textContent=t('drug');if(S.otkryla){S.otkryla=false;S.sila='obuchennaya'}setGame(S.game);if(revansh){revansh=false;start()}});
$('again').onclick=()=>{revansh=true;$('end').close()};$('close').onclick=()=>$('end').close();
$('home').onclick=e=>{if(S.state==='playing'&&!confirm(t('confirmLeave')))e.preventDefault()};
// Язык: RU/EN в шапке; поля перезагружаются (его игры по-английски — подменой строк в рамке).
$('lang').onclick=()=>{if(S.state==='playing')return;setLang(lang()==='en'?'ru':'en');setGame(S.game)};
for(const f of [$('fYou'),$('fFly')])f.addEventListener('load',()=>{if(lang()==='en')frameEnglish(f.contentWindow)});
// В рамке мухи её кнопки не нажимаются (рамка не кликается) — и не рисуются: Тестер 21.11 «нарисованы её кнопки и ПАУЗА».
// Его стиль не меняется: правило кладёт страница поединка внутрь рамки мухи, видимость — hidden, раскладка та же.
// В твоей рамке — то же для его меню (Сергей 23.11 «Да, прячь»): НОВАЯ ИГРА, ЗВУК, МУЗЫКА, ОТКАТ, КАК ИГРАТЬ, ПАУЗА, ⇄.
// Стрелки Тетколора (.touch) остаются: без них на телефоне не сыграть. Только в поединке — сами игры не правятся (п.15).
const SKRYT_OBA='.brand,#message,.records,.sidebar-bottom,.sidebar-top .meter:nth-child(2),.topline,.global-scores,.panel.stats p.eyebrow:nth-of-type(n+3),.panel.stats strong:nth-of-type(n+3)';
const SKRYT={fFly:SKRYT_OBA+',.touch,.keyboard,.swipe-hint,.panel.controls button,.music,.sidebar-bottom .action',
  fYou:SKRYT_OBA+',.action,.panel.controls button,.music,.swap-keys,.sidebar-bottom .action'};
for(const id in SKRYT)$(id).addEventListener('load',()=>{try{const d=$(id).contentDocument,st=d.createElement('style');
  st.textContent=SKRYT[id]+'{visibility:hidden!important}';d.head.append(st)}catch{}fitSoon()});
const verdict=(y,f)=>y>f?t('youWin',y-f):f>y?t('flyWins',f-y):t('draw');
// Итог крупно: «ты : муха», вердикт и сколько не хватило до победы (судья, если ответил, уточняет числа).
function itog(y,f){$('itY').textContent=y;$('itF').textContent=f;$('verdict').textContent=verdict(y,f);$('nehvat').textContent=S.sdalsya?'':f>y?t('nehvat',f-y+1):f===y?t('nichyaHint'):S.lich?.rekord?t('noviyRekord',y-f):S.lich?.streak>1?t('seriya',S.lich.streak):'';
  if(f>y&&S.lich?.rekord)$('nehvat').textContent+=' · '+t('noviyRekord',y-f);
  if(S.otkryla)$('nehvat').textContent=t('otkryla');
  if(S.vyzov&&S.vyzov.ty!=null)$('nehvat').textContent=t(y>S.vyzov.ty?'drugPobit':y===S.vyzov.ty?'drugRavno':'drugNe',y,S.vyzov.ty)}
morgat();setLang(lang());addEventListener('resize',()=>{fitSoon();showPad();silaTexts(S.game)});setGame(S.game);setTimeout(fitFly,0);
window.__duel={state:()=>({...S,fly:!!S.fly,...scores()}),start,setGame,setSila:s=>silaBtns().find(b=>b.dataset.s===s)?.click()};
