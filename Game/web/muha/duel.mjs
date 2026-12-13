// Поединок на настоящих играх Сергея. Оба поля — его страницы во фреймах с ?fly (партия поединка не трогает
// его сохранение, рекорды и лидерборд). Слева ходишь ты; справа ходит мозг мухи (грибовидное тело MaleCNS).
// Здесь — партия (старт, минута, итог) и стартовый экран; рамки полей — ramki.mjs, руки мухи — hody.mjs,
// облако и таблица — tablitsa.mjs, наполнение стартового экрана — start.mjs, личное — lichnoe.mjs.
import {loadMB,newMBFly,loadUroven,urovniIgry} from './mb-ui.mjs?v=8';
import {t,lang,setLang,frameEnglish} from './i18n.mjs?v=29';
import {previews,silaTexts,startTop,morgat,moiItog} from './start.mjs?v=13';import {moya,moyVes,otkryt,podklyuchit} from './rost.mjs?v=11';
import {zapisat} from './lichnoe.mjs?v=3';
import * as ramki from './ramki.mjs?v=6';
import * as hody from './hody.mjs?v=5';
import * as tab from './tablitsa.mjs?v=6';
import * as povtor from './povtor.mjs?v=5';
const {fitFly,fitSoon,podpravit}=ramki,{api,igraKey,segodnya,topFilter,track}=tab;

const $=id=>document.getElementById(id),Q=new URLSearchParams(location.search),QUIET=Q.has('quiet')||Q.has('test');
const MATCH_MS=60000,BLOKI=['classic','pixel','glass','outline','faceted','neon','crt','chrome','candy','circuit'];
const SILA_URL=['novorozhdennaya','obuchennaya','moya'].includes(Q.get('sila'))?Q.get('sila'):null,UR_URL=/^[1-9]$/.test(Q.get('uroven')||'')?+Q.get('uroven'):null;
const S={seed:0,you:null,flyDone:false,sila:SILA_URL||'obuchennaya',game:Q.get('game')==='tetcolor'?'tetcolor':'lines',
  state:'idle',t0:0,fly:null,timer:0,moves:0,flyMs:[],token:0};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const hookOf=f=>{try{return S.game==='lines'?f.contentWindow.__flyLines:f.contentWindow.__flyTetcolor}catch{return null}};
ramki.svyazat(S);hody.svyazat(S,hookOf);tab.svyazat(S,itog);
function srcFor(who,igra=false){ // до ИГРАТЬ рамки тихие: превью на стартовом экране не звучит (Сергей 30.11, вкладка с динамиком)
  const base=S.game==='lines'?'/lines/':'/tetcolor/',p=new URLSearchParams({fly:who,seed:String(S.seed)});
  // Тетколор: один вид блоков у тебя и у мухи (его параметр ?blocks — иначе каждая рамка бросает свой; Fable 28.11, п.3)
  if(S.game==='tetcolor')p.set('blocks',BLOKI[S.seed%BLOKI.length]);
  if(who==='muha'||QUIET||!igra)p.set('quiet','1');if(lang()==='en')p.set('lang','en');if(Q.has('test'))p.set('test','1');
  return `${base}?${p}`}
async function waitHook(f,seed){
  for(let i=0;i<200;i++){const h=hookOf(f);if(h&&(seed===undefined||h.seed===seed))return h;await sleep(50)}
  throw new Error('no game hook')}

// ── расклад ──
const newSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]%4000000000;
// Вызов друга (разбор Fable 27.11, п.5): ?zerno=…&ty=… — тот же расклад и счёт того, кто вызвал. Первая партия — на этом раскладе.
// «Тот же расклад» в окне итога — реванш на своём зерне. S.zadano — зерно следующего старта (сервер даёт его, если оно в пуле).
const VYZOV=(()=>{const z=Number(Q.get('zerno')),ty=Number(Q.get('ty'));
  return Q.has('zerno')&&Number.isInteger(z)&&z>=0?{zerno:z,ty:Number.isFinite(ty)?ty:null}:null})();
S.vyzov=VYZOV;S.zadano=VYZOV?VYZOV.zerno:null;

function setGame(g){
  if(S.state==='playing')return;
  if(S.game!==g){S.zadano=null;S.vyzov=null} // вызов — только на его игре
  $('think').textContent=t('waiting');setTimeout(showPad,0);S.game=g;
  S.seed=Q.has('seed')?Number(Q.get('seed'))>>>0:S.zadano??newSeed();vyzovStroka();
  document.body.dataset.game=g;$('gLines').setAttribute('aria-selected',String(g==='lines'));$('gTet').setAttribute('aria-selected',String(g==='tetcolor'));
  flyLine();$('fYou').src=srcFor('ty');$('fFly').src=srcFor('muha');S.fly=null;
  $('sYou').textContent='0';$('sFly').textContent='0';$('clock').textContent='1:00';S.state='idle';$('go').textContent=t('start');
  document.body.classList.remove('youdone','over');
  $('play').disabled=false;$('play').textContent=t(S.arena==='pulse'?'vPulse':S.arena?'vArenu':'play');
  previews();vybor();loadMB().then(()=>{if(S.game===g)vybor()}).catch(()=>{}); // подписи полного уровня — из данных мозга
  silaTexts(g);moiItog(g,silaKey());startTop(g,api,topFilter,S.sila,S.den?segodnya():'')}

// ── партия ──
function knopkiStarta(zhdu){
  $('go').disabled=zhdu;$('play').disabled=zhdu;$('go').textContent=t(zhdu?'wait':'start');$('play').textContent=t(zhdu?'wait':'play')}
async function start(){
  if(S.state==='playing')return;knopkiStarta(true);
  try{
    await loadMB();const ur=S.smotret?urovniIgry(S.game).at(-1):uroven(),obuch=S.smotret||S.sila==='obuchennaya',weights=obuch&&!ur.polnaya?await loadUroven(S.game,ur.k):null;
    const moyW=S.sila==='moya'&&!S.smotret?moyVes(S.game):null;S.fly=newMBFly(S.game,{trained:obuch,weights:moyW||weights});S.vZachet=!S.smotret&&S.sila==='obuchennaya'&&ur.polnaya;
    // «Смотреть» (обложка 08.12: «смотреть, как мухи воюют»): слева муха ур. 1, справа обученная, один расклад, ходов поровну
    if(S.smotret){const u1=urovniIgry(S.game)[0];S.lev={moves:0,flyMs:[],flyDone:false,flyFinal:null,k:u1.k,partiy:u1.partiy};S.flyL=newMBFly(S.game,{trained:true,weights:await loadUroven(S.game,u1.k)})}
    // с обученной мухой — зерно у сервера-судьи (таблица); поля перезагружаются на его зерне
    Object.assign(S,{startId:null,sud:null,sudP:null,sudErr:'',topErr:''});
    if(S.vZachet&&!Q.has('seed')){ // в зачёт (таблица, судья) — только полностью обученная; уровни ниже — тренировка
      try{const st=await api('/muha/start',{igra:igraKey(),...(S.den?{den:true}:S.zadano!=null?{zerno:S.zadano}:{})});
        S.seed=st.zerno;S.startId=st.start;$('fFly').src=srcFor('muha')}
      catch(e){S.topErr=t('topDown',e.message)}}
    await new Promise(r=>{$('fYou').addEventListener('load',r,{once:true});$('fYou').src=S.smotret?srcFor('muha',true):srcFor('ty',true)}); // твоё поле — со звуком; в «смотреть» — поле второй мухи
    const [hy,hf]=await Promise.all([waitHook($('fYou'),S.seed),waitHook($('fFly'),S.seed)]);hy.start();hf.start();odinVid()}
  catch(e){$('note').textContent=$('startHint').textContent=t('notStarted')+(e?.message||e);knopkiStarta(false);return}
  await fitFly(); // партия уже идёт в рамках — подогнать под её раскладку, пока шторки закрыты
  S.zadano=null;S.flyVybyla=S.tyVybyl=null;povtor.nachat(S.game);document.body.classList.add('playing');
  Object.assign(S,{state:'playing',t0:performance.now(),moves:0,flyMs:[],you:null,flyDone:false,flyFinal:null,token:S.token+1});
  $('go').disabled=false;$('go').textContent=t('giveUp');
  for(const b of [$('gLines'),$('gTet'),$('lang'),...silaBtns()])b.disabled=true;
  try{$('fYou').contentWindow.focus()}catch{}
  S.popytka=(S.popytka||0)+1;track('muha-start',{igra:S.game,sila:silaKey(),popytka:S.popytka});
  tick();
  (S.game==='lines'?hody.linesLoop:hody.tetLoop)(S.token).catch(e=>{console.warn(e);S.flyDone=true;$('note').textContent=t('stumbled')+(e?.message||e)});
  if(S.smotret){document.body.classList.add('smotret');$('youLbl').textContent=t('muhaUr',S.lev.k);$('levPodpis').textContent=t('smPole',S.lev.partiy);$('go').textContent=t('smStop');$('flyLbl').textContent=t('flyLblO');
    (S.game==='lines'?hody.linesLoop:hody.tetLoop)(S.token,S.lev,'fYou',S.flyL,false).catch(e=>{console.warn(e);S.lev.flyDone=true})}}
// Линии бросают вид поля и фон на каждую партию в каждой рамке свой — у мухи ставим тот же, что выпал тебе (Fable 28.11, A).
// Только вид (data-board-style/back-style на его body), правила и шары не трогаются.
function odinVid(){if(S.game!=='lines')return;try{const a=$('fYou').contentDocument.body.dataset,b=$('fFly').contentDocument.body.dataset;
  for(const k of ['boardStyle','backStyle'])if(a[k])b[k]=a[k]}catch{}}
function scores(){
  const a=hookOf($('fYou'))?.state(),b=hookOf($('fFly'))?.state();
  return {you:S.you?S.you.score:(S.smotret&&S.lev?.flyFinal!=null?S.lev.flyFinal:a?.score??0),fly:S.flyFinal??b?.score??0,youOver:!!S.you||!!a?.gameOver||(S.smotret&&!!S.lev?.flyDone),flyOver:S.flyDone||!!b?.gameOver}}
// Твоя минута кончилась (или партия): дожидаемся, пока его игра закончит начатый ход, и фиксируем счёт и журнал.
async function youDone(){
  if(S.you)return;S.you={score:0,log:[]};const h=hookOf($('fYou'));
  const zabita=!!h?.state()?.gameOver;$('timeup').querySelector('b').textContent=t(zabita?'doskaZabita':'timeUp');document.body.classList.add('youdone');
  for(let w=0;w<80&&h;w++){const st=h.state();if(!st.locked&&!st.resolving)break;await sleep(50)}
  const st=h?.state();S.you={score:(S.smotret&&S.lev?.flyFinal!=null?S.lev.flyFinal:st?.score??0),log:h?.log?h.log():[],seed:h?.seed??null};
  if(S.startId)S.sudP=api('/muha/finish',{start:S.startId,log:S.you.log}).then(j=>{S.sud=j},e=>{S.sudErr=e.message})}
function tick(){
  if(S.state!=='playing')return;podpravit();
  const s=scores(),left=Math.max(0,MATCH_MS-(performance.now()-S.t0)),sec=Math.ceil(left/1000);
  const ys=hookOf($('fYou'))?.state(),fs=hookOf($('fFly'))?.state();povtor.snimok(ys,fs,s.you,s.fly);
  // доска забита раньше минуты — так и сказать, а не экраном его игры
  if(fs?.gameOver&&!S.flyVybyla){S.flyVybyla=$('clock').textContent;$('think').textContent=t('muhaVybyla',S.flyVybyla)}
  if(ys?.gameOver&&!S.tyVybyl)S.tyVybyl=$('clock').textContent;
  $('sYou').textContent=s.you;$('sFly').textContent=s.fly;$('clock').textContent=`${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`;
  if(((left<=0&&!S.smotret)||s.youOver)&&!S.you)youDone(); // в «смотреть» левая муха доигрывает свои ходы, как правая
  if(S.you&&S.you.log&&s.flyOver)return finish(left<=0?'time':'both');
  S.timer=setTimeout(tick,200)}
function finish(reason){
  if(S.state!=='playing')return;S.state='over';document.body.classList.remove('playing');clearTimeout(S.timer);
  const s=scores();$('sYou').textContent=s.you;$('sFly').textContent=s.fly;
  povtor.snimok(hookOf($('fYou'))?.state(),hookOf($('fFly'))?.state(),s.you,s.fly);$('povtorBox').hidden=true;$('itogKnopki').classList.remove('povtorRezhim');
  $('povtorBtn').hidden=!povtor.estPovtor();
  for(const b of [$('gLines'),$('gTet'),$('lang'),...silaBtns()])b.disabled=false;$('go').textContent=t('start');
  const ms=S.flyMs.slice().sort((a,b)=>a-b),med=ms.length?ms[ms.length>>1]:0;
  ramki.perenavesti(); // поля ужимаются под полосу итога — тот же вид, только масштаб (Fable 28.11, п.10)
  S.sdalsya=reason==='quit';S.lich=S.smotret?null:zapisat(S.game,silaKey(),s.you,s.fly);
  // победил — предложить следующую ступень: новорождённая → обученная ур.1 → … (п.9)
  S.dalshe=s.you>s.fly&&reason!=='quit'&&!S.smotret?sleduyushiy():null;
  itog(s.you,s.fly);if(S.smotret){$('verdict').textContent=s.fly>s.you?t('smObuch',s.fly-s.you):s.you>s.fly?t('smUr',S.lev.k,s.you-s.fly):t('draw');$('nehvat').textContent=t('smPodskaz')}document.body.classList.remove('youdone');document.body.classList.add('over');$('end').classList.remove('vysokiy','povtorM');
  $('think').textContent=S.flyVybyla?t('muhaVybyla',S.flyVybyla):'';
  $('detail').textContent=[t(reason==='time'?'rTime':reason==='quit'?'rQuit':'rBoth'),S.tyVybyl&&t('tyVybyl',S.tyVybyl),S.flyVybyla&&t('muhaVybyla',S.flyVybyla)].filter(Boolean).join(' · ');
  window.__duelReport={reason,...s,flyMoves:S.moves,thinkMedianMs:med,seed:S.seed,sila:silaKey(),game:S.game,youLog:S.you?.log||[],
    flyLog:(hookOf($('fFly'))?.log?.()||[]).slice(0,S.moves),flyPieces:hookOf($('fFly'))?.state?.().pieces??null};
  $('end').showModal();ramki.perenavesti();
  if(S.smotret){track('muha-smotret-itog',{igra:S.game,ur1:s.you,obuchennaya:s.fly});$('top').hidden=true;return}
  track('muha-itog',{igra:S.game,sila:silaKey(),ty:s.you,muha:s.fly,itog:s.you>s.fly?'pobeda':s.you===s.fly?'nichya':'porazhenie'});
  if(reason!=='quit')tab.showTop();else $('top').hidden=true}

// ── итог ──
const verdict=(y,f)=>y>f?t('youWin',y-f):f>y?t('flyWins',f-y):t('draw');
// Итог крупно: «ты : муха», вердикт и сколько не хватило до победы (судья, если ответил, уточняет числа).
function itog(y,f){
  $('itY').textContent=y;$('itF').textContent=f;$('verdict').textContent=verdict(y,f);
  let s=S.sdalsya||f>y?'':f===y?t('nichyaHint'):S.lich?.rekord?t('noviyRekord',y-f):S.lich?.streak>1?t('seriya',S.lich.streak):'';
  if(f>y&&!S.sdalsya&&!S.smotret)s=razbor(y,f)||s;
  if(f>y&&S.lich?.rekord)s=t('noviyRekord',y-f);
  if(S.dalshe)s=t('dalshe',S.dalshe.k,S.dalshe.median);
  if(S.vyzov&&S.vyzov.ty!=null)s=t(y>S.vyzov.ty?'drugPobit':y===S.vyzov.ty?'drugRavno':'drugNe',y,S.vyzov.ty);
  $('nehvat').textContent=s}
// Разбор поражения (Шелл, «Искусство геймдизайна», линза обратной связи): не «муха сильнее», а где проиграл —
// «ты вёл до 41-й секунды» или «разрыв набежал на 20–30-й». Видно, что поправимо, — хочется ещё раз.
function razbor(y,f){const r=povtor.ryad();if(r.length<5)return '';const sek=ms=>Math.min(60,Math.max(1,Math.round(ms/1000)));
  const malo=f-y<=Math.max(10,f*0.15)?t('razborMalo',f-y)+' ':'';let vel=null,maxV=0;
  for(const [ms,a,b] of r)if(a>b){vel=ms;maxV=Math.max(maxV,a-b)}
  if(vel!=null&&maxV>0)return malo+t('razborVel',sek(vel),maxV);
  let luch=null;for(let i=0;i<r.length;i++){let j=i;while(j+1<r.length&&r[j+1][0]-r[i][0]<=10000)j++;
    const dy=r[j][1]-r[i][1],df=r[j][2]-r[i][2];if(df-dy>0&&(!luch||df-dy>luch.d))luch={d:df-dy,a:sek(r[i][0]),b:sek(r[j][0]),dy,df}}
  return luch?malo+t('razborRyvok',luch.a,luch.b,luch.df,luch.dy):malo}
// Окно итога закрыто любым путём (Закрыть, Esc) → новый расклад и рабочая ИГРАТЬ (раньше висело «ЖДУ…» навсегда — разбор Fable 27.11).
// «Ещё раз» — реванш в одно нажатие: закрыть, новый расклад и сразу старт.
let revansh=false;
$('end').addEventListener('close',()=>{
  if(S.state!=='over')return;S.vyzov=null;$('drug').textContent=t('drug');
  if(S.dalshe&&revansh){S.sila='obuchennaya';S.uroven=S.dalshe.k}S.dalshe=null;
  if(!revansh)S.smotret=false;document.body.classList.remove('smotret');$('youLbl').textContent=t('you');$('levPodpis').textContent=t('tvoePole');
  setGame(S.game);fitSoon();if(revansh){revansh=false;start()}});
$('again').onclick=()=>{revansh=true;$('end').close()};$('close').onclick=()=>$('end').close();
$('tot').onclick=()=>{S.zadano=S.seed;revansh=true;$('end').close()};
// Повтор и шаринг (разбор Fable 27.11): минута за 10 с на холсте; ролик (webm) и картинка итога (png) — файлом:
// на телефоне «Поделиться», иначе скачать.
async function otdat(blob,imya){
  const file=new File([blob],imya,{type:blob.type});
  try{if(navigator.canShare&&navigator.canShare({files:[file]})&&matchMedia('(pointer:coarse)').matches){await navigator.share({files:[file],title:document.title,text:t('drugTekst',+$('itY').textContent)});return}}catch{}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=imya;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
$('povtorBtn').onclick=async()=>{$('itogKnopki').classList.add('povtorRezhim');$('povtorBox').hidden=false;$('end').classList.add('vysokiy','povtorM');track('muha-povtor',{igra:S.game});await povtor.igrat($('povtorCv'))};
$('povtorZakr').onclick=()=>{$('povtorBox').hidden=true;$('itogKnopki').classList.remove('povtorRezhim');$('end').classList.remove('povtorM');$('end').classList.toggle('vysokiy',!$('top').hidden)};
$('povtorRolik').onclick=async()=>{const b=$('povtorRolik');b.disabled=true;b.textContent=t('pishu');
  try{const v=await povtor.igrat($('povtorCv'),{zapis:true});if(v)await otdat(v,'muha-povtor.webm');b.textContent=v?t('sohrRolik'):t('netZapisi')}finally{b.disabled=false}};
$('povtorKart').onclick=async()=>{const b=await povtor.kartinka($('povtorCv'));if(b)await otdat(b,'muha-itog.png')};
// Вызвать друга: ссылка на этот расклад с твоим счётом; «Поделиться» на телефоне, иначе — в буфер обмена.
$('drug').onclick=async()=>{
  const y=+$('itY').textContent,u=new URL(location.pathname,location.origin);
  for(const [k,v] of [['game',S.game],['sila',S.sila],['zerno',S.seed],['ty',y]])u.searchParams.set(k,v);if(S.sila==='obuchennaya'&&!uroven().polnaya)u.searchParams.set('uroven',uroven().k);
  if(Q.has('test'))u.searchParams.set('test','1');
  const txt=t('drugTekst',y);track('muha-vyzov',{igra:S.game});
  try{if(navigator.share&&matchMedia('(pointer:coarse)').matches){await navigator.share({title:document.title,text:txt,url:u.href});return}}catch{}
  try{await navigator.clipboard.writeText(txt+' '+u.href);$('drug').textContent=t('drugSkopir')}catch{prompt(t('drug'),u.href)}};

// ── стартовый экран: муха, лестница, вызов, дуэль дня ──
function silaBtns(){return [...document.querySelectorAll('.sila button')]}
// Какая муха играет — подпись под её счётом в шапке (сила — на карточке старта).
function flyLine(){$('flyLbl').textContent=S.sila==='moya'?t('flyLblM',moya(S.game)?.partiy||0):S.sila==='obuchennaya'?t('flyLblO')+' · '+t('urKor',uroven().k):t('flyLblN')}
// Выбор мухи (Сергей 27.11: «обученная доступна сразу с тремя режимами сложности-обученности»): новорождённая — тренировка,
// обученная — уровни: та же муха после разного числа партий (mb-ui UROVNI); последний уровень — полное обучение, только он в зачёт.
S.uroven=UR_URL;
const uroven=()=>{const u=urovniIgry(S.game);return u.find(x=>x.k===S.uroven)||u.at(-1)};
const silaKey=()=>S.sila==='obuchennaya'?`obuchennaya:${uroven().k}`:S.sila==='moya'?'moya':'novorozhdennaya';
// следующая ступень после победы: новорождённая → обученная ур.1; ур.k → ур.k+1; на полной — нет
function sleduyushiy(){const u=urovniIgry(S.game);if(S.sila==='moya')return null;if(S.sila!=='obuchennaya')return u[0];const i=u.indexOf(uroven());return u[i+1]||null}
function vybor(){
  if(S.den){S.sila='obuchennaya';S.uroven=null}
  for(const x of silaBtns())x.setAttribute('aria-checked',String(x.dataset.s===S.sila));
  const box=$('urovni'),u=urovniIgry(S.game),tek=uroven();box.hidden=(S.sila!=='obuchennaya'&&S.sila!=='moya')||S.den;
  box.classList.remove('stepper');
  if(S.sila==='moya'){const v=moya(S.game),b=document.createElement('button');b.type='button';b.className='rostVhod';
    b.textContent=t('rostVhod',v?.partiy||0,v?.hist?.length?Math.round(v.hist.slice(-3).reduce((a,x)=>a+x[1],0)/Math.min(3,v.hist.length)):0);b.onclick=()=>{if(S.state!=='playing')otkryt(S.game)};box.replaceChildren(b);return}
  const i=u.findIndex(x=>x.k===tek.k),shag=d=>{const n=u[i+d];if(!n||S.state==='playing')return;S.uroven=n.k;setGame(S.game)};
  const kn=(d,tx,aria)=>{const b=document.createElement('button');b.type='button';b.className='urShag';b.textContent=tx;b.setAttribute('aria-label',aria);b.disabled=!u[i+d];b.onclick=()=>shag(d);return b};
  const mid=document.createElement('p');mid.className='urTek';mid.setAttribute('aria-live','polite');mid.innerHTML=`<b>${t('urKor',tek.k)}</b><small>${t('urPodpis',tek.partiy,tek.median,tek.polnaya)}</small>`;
  box.classList.add('stepper');box.replaceChildren(kn(-1,'◀',t('urKor',u[i-1]?.k??tek.k)),mid,kn(1,'▶',t('urKor',u[i+1]?.k??tek.k)))}
for(const b of silaBtns())b.onclick=()=>{
  if(S.state==='playing')return;
  if(S.den&&b.dataset.s!=='obuchennaya')vkladka(false,false);
  S.sila=b.dataset.s;setGame(S.game)};
function vyzovStroka(){
  const el=$('vyzovTxt');el.hidden=!S.vyzov&&!S.den;
  el.textContent=S.vyzov?(S.vyzov.ty!=null?t('vyzovBanner',S.vyzov.ty):t('vyzovBannerBez')):S.den?t('denBanner'):''}
function vkladka(den,zanovo=true){
  S.den=den;$('tVse').setAttribute('aria-selected',String(!den));$('tDen').setAttribute('aria-selected',String(den));if(zanovo)setGame(S.game)}
$('tVse').onclick=()=>{if(S.state!=='playing')vkladka(false)};$('tDen').onclick=()=>{if(S.state!=='playing')vkladka(true)};
// Внешние плитки (Сергей 08.12: «везде, где есть мозги мухи… сразу можно начинать»): Арена мух (Винтовые) и Pulse Arena —
// выбор показывает кадр боя вместо мух, ИГРАТЬ ведёт в игру.
const VNESH={arena:{href:Q.get('arena')||'/muha/arena/',knopka:'vArenu',zag:'arenaZag',txt:'arenaTxt',video:'art/arena-boy.mp4',poster:'art/arena-kadr.jpg?v=2',sobytie:'muha-arena'},
  pulse:{href:Q.get('pulse')||'/pulse-arena/',knopka:'vPulse',zag:'pulseZag',txt:'pulseTxt',video:null,poster:'art/pulse-kadr.jpg?v=1',sobytie:'muha-pulse'}};
const VK={arena:'gArena',pulse:'gPulse'};
function rezhimArena(kto){kto=kto===true?'arena':kto||null;S.arena=kto;const v=$('arenaVideo'),d=VNESH[kto];
  document.body.dataset.rezhim=kto?'arena':'';$('arenaInfo').hidden=!kto;for(const [k,id] of Object.entries(VK))$(id).setAttribute('aria-selected',String(k===kto));
  if(d){$('gLines').setAttribute('aria-selected','false');$('gTet').setAttribute('aria-selected','false');$('play').textContent=t(d.knopka);
    $('arenaZag').dataset.t=d.zag;$('arenaZag').textContent=t(d.zag);$('arenaTxt').dataset.t=d.txt;$('arenaTxt').textContent=t(d.txt);v.poster=d.poster;
    if(d.video){if(!v.getAttribute('src'))v.src=d.video;v.play().catch(()=>{})}else{v.pause();v.removeAttribute('src');v.load()}}
  else{v.pause();$('play').textContent=t('play')}}
$('gArena').onclick=()=>{if(S.state!=='playing')rezhimArena('arena')};$('gPulse').onclick=()=>{if(S.state!=='playing')rezhimArena('pulse')};
$('gLines').onclick=()=>{rezhimArena(null);setGame('lines')};$('gTet').onclick=()=>{rezhimArena(null);setGame('tetcolor')};
$('play').onclick=()=>{const d=VNESH[S.arena];if(d){track(d.sobytie,{});location.href=d.href}else{S.smotret=false;if(S.sila==='moya'&&!moya(S.game)?.partiy)otkryt(S.game);else start()}};
$('smotret').onclick=()=>{if(S.state==='playing')return;S.smotret=true;track('muha-smotret',{igra:S.game});start()};
$('go').onclick=()=>S.state==='playing'?(confirm(t('confirmGiveUp'))&&(S.you=S.you||{score:scores().you,log:null},finish('quit'))):start();
$('home').onclick=e=>{if(S.state==='playing'&&!confirm(t('confirmLeave')))e.preventDefault()};
// Язык: RU/EN в шапке; поля перезагружаются (его игры по-английски — подменой строк в рамке).
$('lang').onclick=()=>{if(S.state==='playing')return;setLang(lang()==='en'?'ru':'en');setGame(S.game)};
for(const f of [$('fYou'),$('fFly')])f.addEventListener('load',()=>{if(lang()==='en')frameEnglish(f.contentWindow)});
// Свои стрелки для Тетколора на сенсорном экране лёжа (в этой раскладке у его игры их нет) — жмут его же move/cycle/hardDrop.
// По высоте экрана, не по типу указателя: на телефоне лёжа указатель бывает «мышью» (Тестер 21.11, 844×390).
function showPad(){$('pad').hidden=!(S.game==='tetcolor'&&(matchMedia('(pointer:coarse)').matches||matchMedia('(min-aspect-ratio:1/1) and (max-height:520px)').matches))}
for(const b of $('pad').querySelectorAll('button'))b.onclick=()=>{
  const h=hookOf($('fYou'));if(!h||S.state!=='playing')return;const k=b.dataset.k;
  if(k==='left')h.move(-1);else if(k==='right')h.move(1);else if(k==='cycle')h.cycle();else h.hardDrop()};

podklyuchit({naBoy:g=>{S.sila='moya';S.smotret=false;setGame(g);start()},naZakrytie:()=>setGame(S.game)});
ramki.pryatatKnopki();tab.formaImeni();morgat();setLang(lang());
addEventListener('resize',()=>{fitSoon();showPad();silaTexts(S.game)});setGame(S.game);setTimeout(fitFly,0);
window.__duel={state:()=>({...S,fly:!!S.fly,...scores()}),start,setGame,setSila:s=>silaBtns().find(b=>b.dataset.s===s)?.click()};
