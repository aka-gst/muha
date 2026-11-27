// Рамка под доску (Рот 23.11, кадры v5): от его страницы в ячейке видна только часть «доска + счёт + следующие»
// (у тебя в Тетколоре на телефоне — и стрелки), увеличенная до ячейки. Его страница рисуется в одном из проверенных
// размеров — берётся тот, где эта часть целиком в странице и доска на экране крупнее. Логотип, строка сообщений,
// рекорды и кнопки спрятаны (SKRYT), сама игра не правится (п.15).
let S;const $=id=>document.getElementById(id);
export function svyazat(state){S=state}

const VID={
  lines:{razmery:[[390,700],[640,560],[860,780]],doska:'#board',chast:['#board','.sidebar-top .preview']},
  // Тетколор: в рамке только стакан — его панель «КОЛОННА» показывает ту же фигуру, что уже падает в стакане (не следующую),
  // поэтому её не берём: стакан ≥70% рамки и не скачет от ширины панели (Рот 28.11, п.11; Fable B).
  tetcolor:{razmery:[[390,780],[960,560],[880,800]],doska:'.well',pole:6,chast:['.well']}};
// Счёт — один, в шапке поединка: свой счёт игр (СЧЁТ, УРОВЕНЬ) в рамках спрятан и в часть не входит; «следующие» остаются.
const NIZKO_LEZHA='(min-aspect-ratio:1/1) and (max-height:520px)';
const nuzhnyStrelki=()=>false; // на сенсорном экране стрелки — наши (#pad под полем), его кнопки в рамке спрятаны
const telefonStoya=()=>matchMedia('(max-aspect-ratio:1/1)').matches;
const frameReady=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,40))));

// Где на его странице «часть»: прямоугольник видимых элементов; целиком ли она в странице; видны ли его стрелки.
function chastOf(f,vw,vh){
  try{
    const d=f.contentDocument,w=d.defaultView,V=VID[S.game],bd=d.querySelector(V.doska);
    if(!bd||bd.matches('.quake,.quake-b'))return null; // стакан трясётся — мерить нечего
    let l=1e9,t=1e9,r=-1e9,b=-1e9;
    for(const sel of [...V.chast,...(f.id==='fYou'?['.touch']:[])])for(const e of d.querySelectorAll(sel)){
      const st=w.getComputedStyle(e),q=e.getBoundingClientRect();
      if(st.display==='none'||st.visibility==='hidden'||q.width<2||q.height<2)continue;
      l=Math.min(l,q.left);t=Math.min(t,q.top);r=Math.max(r,q.right);b=Math.max(b,q.bottom)}
    // видна ли «следующая» (у Тетколора в телефонной раскладке он её прячет — Fable 28.11, п.4)
    const pv=d.querySelector(S.game==='lines'?'#next':'.panel.controls .preview'),prevyu=!!pv&&w.getComputedStyle(pv).display!=='none'&&pv.getBoundingClientRect().height>4;
    const tch=d.querySelector('.touch'),strelki=!!tch&&w.getComputedStyle(tch).display!=='none'&&tch.getBoundingClientRect().height>10;
    if(r<l)return null;
    // поле вокруг: в Тетколоре стакан при сжигании трясётся (его .quake, до ±9 px с поворотом) — тряска (сила 1–2) остаётся в рамке
    const celikom=l>=-.5&&t>=-.5&&r<=vw+.5&&b<=vh+.5,P=VID[S.game].pole||0;l-=P;t-=P;r+=P;b+=P;
    return {l,t,w:r-l,h:b-t,doska:bd.getBoundingClientRect().width,celikom,strelki,prevyu}
  }catch{return null}}

// Подгонка обоих полей вместе (Сергей 27.11: «два одинаковых поля»): один размер страницы на оба — тот, где меньший
// из двух стаканов на экране крупнее; затем общий масштаб — меньший из двух.
async function fitOba(){
  const ff=[$('fYou'),$('fFly')];for(const f of ff)f.dataset.fitting='1';
  const tok=String(+(ff[0].dataset.fitTok||0)+1);ff[0].dataset.fitTok=tok;
  try{
    const boxes=ff.map(f=>f.parentElement.getBoundingClientRect()),WH=boxes.map(b=>[b.width-4,b.height-4]);
    if(WH.some(([W,H])=>W<10||H<10))return;
    let best=null;
    for(const [vw,vh] of VID[S.game].razmery){
      for(const f of ff){f.style.width=vw+'px';f.style.height=vh+'px'}await frameReady();if(ff[0].dataset.fitTok!==tok)return;
      const cs=ff.map(f=>chastOf(f,vw,vh));if(cs.some(c=>!c||!c.celikom))continue;
      // твоё поле на сенсорном экране: размер годится, только если в нём видны его стрелки (лёжа на низком экране — наши, #pad)
      if(nuzhnyStrelki()&&!cs[0].strelki)continue;
      const ks=cs.map((c,i)=>Math.min(WH[i][0]/c.w,WH[i][1]/c.h,3)),k=Math.min(...ks);
      // телефон стоя: раскладку выбирает твоё поле (по нему жмёшь), иначе — меньшая из двух досок при общем масштабе
      const doska=telefonStoya()?cs[0].doska*ks[0]:Math.min(...cs.map(c=>c.doska))*k;
      // раскладка с видной «следующей» важнее, чем доска чуть крупнее (у Тетколора следующей нет — не требуется)
      const pv=S.game!=='lines'||cs.every(c=>c.prevyu);if(!best||(pv&&!best.pv)||(pv===best.pv&&doska>best.doska*1.02))best={vw,vh,cs,k,doska,pv}}
    if(!best){const [vw,vh]=VID[S.game].razmery.at(-1);best={vw,vh,k:Math.min(...WH.map(([W,H])=>Math.min(W/vw,H/vh))),cs:ff.map(()=>({l:0,t:0,w:vw,h:vh}))}}
    // телефон стоя: поля не равны — твоё крупнее (по нему жмёшь), мухино меньше (на него смотришь); Рот 28.11, п.5
    kObsh=telefonStoya()?3:best.k;
    ff.forEach((f,i)=>{f.style.width=best.vw+'px';f.style.height=best.vh+'px';f.style.left='0px';f.style.top='0px';f.dataset.razmer=best.vw+'x'+best.vh;navesti(f,best.cs[i])})
  }finally{for(const f of ff)delete f.dataset.fitting}}
// Навести ячейку на часть страницы; во время партии — заново, если его раскладка сдвинулась (перевод, «УРОВЕНЬ 3!»).
// Оба поля — один масштаб (Сергей 27.11: «два одинаковых поля»): после подгонки обоих берётся меньший.
let kObsh=3;
function navesti(f,c){
  const box=f.parentElement.getBoundingClientRect(),W=box.width-4,H=box.height-4,k=Math.min(W/c.w,H/c.h,kObsh);
  f.style.transform=`translate(${2+(W-c.w*k)/2-c.l*k}px,${2+(H-c.h*k)/2-c.t*k}px) scale(${k})`;
  f.dataset.scale=k.toFixed(3);f.dataset.chast=[c.l,c.t,c.w,c.h].map(Math.round).join()}
export function podpravit(){
  for(const f of [$('fYou'),$('fFly')]){
    const [vw,vh]=(f.dataset.razmer||'').split('x').map(Number);if(!vw||f.dataset.fitting)continue;
    const c=chastOf(f,vw,vh);if(!c)continue;
    if(!c.celikom){f.dataset.vylez=String(+(f.dataset.vylez||0)+1);if(+f.dataset.vylez>=3){f.dataset.vylez='0';fitSoon()}continue}
    f.dataset.vylez='0';if([c.l,c.t,c.w,c.h].map(Math.round).join()!==f.dataset.chast)navesti(f,c)}}
export function fitFly(){return fitOba()}
// Ячейки поменяли размер (полоса итога): тот же размер страницы и та же часть, новый общий масштаб — вид не перестраивается.
export function perenavesti(){const ff=[$('fYou'),$('fFly')],cs=ff.map(f=>(f.dataset.chast||'').split(',').map(Number));if(cs.some(c=>!c[2]))return fitSoon();
  kObsh=telefonStoya()?3:Math.min(...ff.map((f,i)=>{const b=f.parentElement.getBoundingClientRect();return Math.min((b.width-4)/cs[i][2],(b.height-4)/cs[i][3],3)}));
  ff.forEach((f,i)=>{const [l,t,w,h]=cs[i];navesti(f,{l,t,w,h})})}
let fitT=0;export const fitSoon=()=>{clearTimeout(fitT);fitT=setTimeout(fitFly,150)};

// В рамке мухи её кнопки не нажимаются (рамка не кликается) — и не рисуются: Тестер 21.11 «нарисованы её кнопки и ПАУЗА».
// В твоей рамке — то же для его меню (Сергей 23.11 «Да, прячь»): НОВАЯ ИГРА, ЗВУК, МУЗЫКА, ОТКАТ, КАК ИГРАТЬ, ПАУЗА, ⇄.
// Стрелки Тетколора (.touch) остаются: без них на телефоне не сыграть. Правило кладёт страница поединка внутрь рамки (п.15).
// Экраны конца и паузы игр в поединке не нужны: их заменяет наш итог (Сергей 27.11, «и это»).
const SKRYT_OBA='.brand,#message,.records,.sidebar-bottom,.sidebar-top .meter,.topline,.global-scores,.panel.stats,'+
  '.overlay,.game-over,.over-art,.pause-screen';
const SKRYT={fFly:SKRYT_OBA+',.touch,.keyboard,.swipe-hint,.panel.controls button,.music,.sidebar-bottom .action',
  fYou:SKRYT_OBA+',.action,.panel.controls button,.music,.swap-keys,.sidebar-bottom .action,.touch,.swipe-hint'};
export function pryatatKnopki(){
  for(const id in SKRYT)$(id).addEventListener('load',()=>{
    try{const d=$(id).contentDocument,st=d.createElement('style');st.textContent=SKRYT[id]+'{visibility:hidden!important}';d.head.append(st)}catch{}
    fitSoon()})}
