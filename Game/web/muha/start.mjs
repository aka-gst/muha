// Стартовый экран «Арена» (вариант A, Сергей 23.11): превью игр, подписи силы мух под выбранную игру, живая таблица.
// Выбор и запуск — в duel.mjs (те же id: gLines/gTet, .sila button[data-s], #play); здесь только наполнение.
import {t} from './i18n.mjs?v=28';import {lichnoe} from './lichnoe.mjs?v=3';import {loadMB,flyStrength} from './mb-ui.mjs?v=8';import {moya,moyaSila} from './rost.mjs?v=11';
const $=id=>document.getElementById(id);

// Превью полей: Линии — его конфетами (/lines/art), Тетколор — его цветами стакана.
const KONF={r:'red',y:'yellow',g:'green',b:'blue',v:'violet',p:'pink',o:'orange'};
const LINES='..r....yy.b.ggggg.p..o..v.b...r..y..',TET='..m....y....c.c..mgy.cymgymgcy';
const TETC={m:'#ff2bd6',y:'#efff00',g:'#00ff85',c:'#00d9ff'};
export function previews(){
  const pl=$('prevLines'),pt=$('prevTet');if(!pl||!pt||pl.childElementCount)return;// 11.12: в карточках живые кадры, схемы не рисуем
  for(const ch of LINES){const s=document.createElement('span');if(KONF[ch])s.style.backgroundImage=`url(/lines/art/ball-konfeta-${KONF[ch]}.png?v=1)`;pl.append(s)}
  for(const ch of TET){const s=document.createElement('span');if(TETC[ch]){s.className='k';s.style.color=TETC[ch]}pt.append(s)}}

// Подписи силы: из замера её мозга для выбранной игры (новорождённая / обученная), правило — по раскладке.
// Под «ТЫ» — твой лучший результат против выбранной мухи в этой игре (если уже играл).
export function moiItog(game,sila){const v=lichnoe(game,sila),el=document.querySelector('[data-t="vsYouSub"]');if(!el)return;
  el.textContent=v?t('moiLuchshiy',v.best,v.games,v.streak):t('vsYouSub')}
export async function silaTexts(game){
  $('ruleText').textContent=t(matchMedia('(max-aspect-ratio:1/1)').matches?'ruleM':'rule');
  try{await loadMB();const n=flyStrength(game,'novorozhdennaya'),o=flyStrength(game,'obuchennaya');
    for(const p of document.querySelectorAll('.silaP'))p.textContent=p.dataset.k==='moya'?t('cardMoya',moya(game)?.partiy||0,moyaSila(game)):p.dataset.k==='obuchennaya'?t(game==='tetcolor'?'cardTrainedTet':'cardTrainedLvl'):t(game==='tetcolor'?'cardNewbornTet':'cardNewborn',n.median); // Тетколор: каскады дают редкие тысячи (медиана 144, максимум 4144 на зёрнах судьи)
    $('startBench').textContent=t('bench',o.median)}
  catch{for(const p of document.querySelectorAll('.silaP'))p.textContent=''}}

// Рекорд выбранной игры (строка под ИГРАТЬ): лучший по разнице «ты − муха» (то же облако и тот же порядок, что в окне итога).
// Счёт — «ты : муха», колонка подписана; на стенде (?test) — проверочные записи test:, помечено в заголовке.
export async function startTop(game,api,filtr,sila,den){
  const test=filtr().includes('"test:');
  $('startTopGame').textContent=t(game)+(den?' · '+t('denZa',den):'')+(test?' · '+t('testRows'):'');$('startHint').textContent=t(sila==='obuchennaya'?'topHint':'topNewbornShort');
  const ol=$('startTopList'),row=(name,score,cls)=>{const li=document.createElement('li');if(cls)li.className=cls;const n=document.createElement('span');n.textContent=name;li.append(n);
    if(score){const b=document.createElement('b');b.textContent=score;li.append(b)}return li};
  // всегда пять строк: пустые места — «свободно» (пустая колонка не висит тёмным полем — Рот 23.11)
  // одна строка: лучший или «пока никого — обыграй муху» (Сергей 08.12: таблицу — в незаметную строку)
  const pyat=items=>items.length?items.slice(0,1).map(it=>row(it.imya_pokaza||t('noName'),`${it.ty} : ${it.muha}`,it.ty>it.muha?'win':'')):[row(t(sila==='obuchennaya'?'nikogo':'nikogoNov'),'','free')];
  try{const f=encodeURIComponent(filtr()),r=await api(`/collections/poedinki_muhi/records?perPage=1&sort=-raznost,sozdano&filter=${f}`);ol.replaceChildren(...pyat(r.items));$('startTop').classList.remove('net')}
  catch(e){ol.replaceChildren();$('startTop').classList.add('net');console.warn('таблица:',e.message)}}// нет таблицы — нет строки (Сергей 11.12)

// Муха моргает раз в 3–5 с на 130 мс (Рот 23.11): две картинки друг на друге, класс morg. Без движения — если человек его отключил.
export function morgat(){const ava=document.querySelector('.ava.fly');if(!ava||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const raz=()=>setTimeout(()=>{ava.classList.add('morg');setTimeout(()=>{ava.classList.remove('morg');raz()},130)},3000+Math.random()*2000);raz()}
