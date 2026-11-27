// Рамка под доску (Рот 23.11, кадры v5): от его страницы в ячейке видна только часть «доска + счёт + следующие»
// (у тебя в Тетколоре на телефоне — и стрелки), увеличенная до ячейки. Его страница рисуется в одном из проверенных
// размеров — берётся тот, где эта часть целиком в странице и доска на экране крупнее. Логотип, строка сообщений,
// рекорды и кнопки спрятаны (SKRYT), сама игра не правится (п.15).
let S;const $=id=>document.getElementById(id);
export function svyazat(state){S=state}

const VID={
  lines:{razmery:[[390,700],[640,560],[860,780]],doska:'#board',chast:['#board','.sidebar-top .meter','.sidebar-top .preview']},
  tetcolor:{razmery:[[390,780],[960,560],[880,800]],doska:'.well',pole:6,chast:['.well','.panel.stats','.panel.controls .eyebrow','.panel.controls .preview']}};
const NIZKO_LEZHA='(min-aspect-ratio:1/1) and (max-height:520px)';
const nuzhnyStrelki=()=>S.game==='tetcolor'&&matchMedia('(pointer:coarse)').matches&&!matchMedia(NIZKO_LEZHA).matches;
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
    const tch=d.querySelector('.touch'),strelki=!!tch&&w.getComputedStyle(tch).display!=='none'&&tch.getBoundingClientRect().height>10;
    if(r<l)return null;
    // поле вокруг: в Тетколоре стакан при сжигании трясётся (его .quake, до ±9 px с поворотом) — тряска (сила 1–2) остаётся в рамке
    const celikom=l>=-.5&&t>=-.5&&r<=vw+.5&&b<=vh+.5,P=VID[S.game].pole||0;l-=P;t-=P;r+=P;b+=P;
    return {l,t,w:r-l,h:b-t,doska:bd.getBoundingClientRect().width,celikom,strelki}
  }catch{return null}}

async function fit(f){f.dataset.fitting='1';try{await fitInner(f)}finally{delete f.dataset.fitting}}
async function fitInner(f){
  const tok=f.dataset.fitTok=String(+(f.dataset.fitTok||0)+1),box=f.parentElement.getBoundingClientRect(),W=box.width-4,H=box.height-4;
  if(W<10||H<10)return;
  let best=null;
  for(const [vw,vh] of VID[S.game].razmery){
    f.style.width=vw+'px';f.style.height=vh+'px';await frameReady();if(f.dataset.fitTok!==tok)return;
    const c=chastOf(f,vw,vh);if(!c||!c.celikom)continue;
    // твоё поле на сенсорном экране: размер годится, только если в нём видны его стрелки (лёжа на низком экране — наши, #pad)
    if(f.id==='fYou'&&nuzhnyStrelki()&&!c.strelki)continue;
    const k=Math.min(W/c.w,H/c.h,3),pusto=Math.max(0,H-c.h*k)/H,cand={vw,vh,c,k,doska:c.doska*k,pusto};
    // крупнее доска; при равенстве (±5%) — меньше пустоты сверху-снизу
    if(!best||cand.doska>best.doska*1.05||(cand.doska>best.doska*.95&&cand.pusto<best.pusto))best=cand}
  if(!best){const [vw,vh]=VID[S.game].razmery.at(-1),k=Math.min(W/vw,H/vh);best={vw,vh,k,c:{l:0,t:0,w:vw,h:vh}}}
  const {vw,vh,c}=best;
  f.style.width=vw+'px';f.style.height=vh+'px';f.style.left='0px';f.style.top='0px';f.dataset.razmer=vw+'x'+vh;navesti(f,c)}

// Навести ячейку на часть страницы; во время партии — заново, если его раскладка сдвинулась (перевод, «УРОВЕНЬ 3!»).
function navesti(f,c){
  const box=f.parentElement.getBoundingClientRect(),W=box.width-4,H=box.height-4,k=Math.min(W/c.w,H/c.h,3);
  f.style.transform=`translate(${2+(W-c.w*k)/2-c.l*k}px,${2+(H-c.h*k)/2-c.t*k}px) scale(${k})`;
  f.dataset.scale=k.toFixed(3);f.dataset.chast=[c.l,c.t,c.w,c.h].map(Math.round).join()}
export function podpravit(){
  for(const f of [$('fYou'),$('fFly')]){
    const [vw,vh]=(f.dataset.razmer||'').split('x').map(Number);if(!vw||f.dataset.fitting)continue;
    const c=chastOf(f,vw,vh);if(!c)continue;
    if(!c.celikom){f.dataset.vylez=String(+(f.dataset.vylez||0)+1);if(+f.dataset.vylez>=3){f.dataset.vylez='0';fitSoon()}continue}
    f.dataset.vylez='0';if([c.l,c.t,c.w,c.h].map(Math.round).join()!==f.dataset.chast)navesti(f,c)}}
export function fitFly(){return Promise.all([fit($('fYou')),fit($('fFly'))])}
let fitT=0;export const fitSoon=()=>{clearTimeout(fitT);fitT=setTimeout(fitFly,150)};

// В рамке мухи её кнопки не нажимаются (рамка не кликается) — и не рисуются: Тестер 21.11 «нарисованы её кнопки и ПАУЗА».
// В твоей рамке — то же для его меню (Сергей 23.11 «Да, прячь»): НОВАЯ ИГРА, ЗВУК, МУЗЫКА, ОТКАТ, КАК ИГРАТЬ, ПАУЗА, ⇄.
// Стрелки Тетколора (.touch) остаются: без них на телефоне не сыграть. Правило кладёт страница поединка внутрь рамки (п.15).
const SKRYT_OBA='.brand,#message,.records,.sidebar-bottom,.sidebar-top .meter:nth-child(2),.topline,.global-scores,'+
  '.panel.stats p.eyebrow:nth-of-type(n+3),.panel.stats strong:nth-of-type(n+3)';
const SKRYT={fFly:SKRYT_OBA+',.touch,.keyboard,.swipe-hint,.panel.controls button,.music,.sidebar-bottom .action',
  fYou:SKRYT_OBA+',.action,.panel.controls button,.music,.swap-keys,.sidebar-bottom .action'};
export function pryatatKnopki(){
  for(const id in SKRYT)$(id).addEventListener('load',()=>{
    try{const d=$(id).contentDocument,st=d.createElement('style');st.textContent=SKRYT[id]+'{visibility:hidden!important}';d.head.append(st)}catch{}
    fitSoon()})}
