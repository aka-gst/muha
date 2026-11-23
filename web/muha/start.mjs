// Стартовый экран «Арена» (вариант A, Сергей 23.11): превью игр, подписи силы мух под выбранную игру, живая таблица.
// Выбор и запуск — в duel.mjs (те же id: gLines/gTet, .sila button[data-s], #play); здесь только наполнение.
import {t} from './i18n.mjs?v=4';import {loadMB,flyStrength} from './mb-ui.mjs?v=6';
const $=id=>document.getElementById(id);

// Превью полей: Линии — его конфетами (/lines/art), Тетколор — его цветами стакана.
const KONF={r:'red',y:'yellow',g:'green',b:'blue',v:'violet',p:'pink',o:'orange'};
const LINES='..r....yy.b.ggggg.p..o..v.b...r..y..',TET='..m....y....c.c..mgy.cymgymgcy';
const TETC={m:'#ff2bd6',y:'#efff00',g:'#00ff85',c:'#00d9ff'};
export function previews(){
  const pl=$('prevLines'),pt=$('prevTet');if(pl.childElementCount)return;
  for(const ch of LINES){const s=document.createElement('span');if(KONF[ch])s.style.backgroundImage=`url(/lines/art/ball-konfeta-${KONF[ch]}.png?v=1)`;pl.append(s)}
  for(const ch of TET){const s=document.createElement('span');if(TETC[ch]){s.className='k';s.style.color=TETC[ch]}pt.append(s)}}

// Подписи силы: из замера её мозга для выбранной игры (новорождённая / обученная), правило — по раскладке.
export async function silaTexts(game){
  $('ruleText').textContent=t(matchMedia('(max-aspect-ratio:1/1)').matches?'ruleM':'rule');
  try{await loadMB();const n=flyStrength(game,'novorozhdennaya'),o=flyStrength(game,'obuchennaya');
    for(const p of document.querySelectorAll('.silaP'))p.textContent=p.dataset.k==='obuchennaya'?t('cardTrained',o.trainGames,o.median):t('cardNewborn',n.median);
    $('startBench').textContent=t('bench',o.median)}
  catch{for(const p of document.querySelectorAll('.silaP'))p.textContent=''}}

// Живая таблица выбранной игры: топ-5 по разнице «ты − муха» (то же облако и тот же порядок, что в окне итога).
export async function startTop(game,api,igraKey,sila){
  $('startTopGame').textContent=t(game);$('startHint').textContent=t(sila==='obuchennaya'?'topHint':'topNewbornShort');
  const ol=$('startTopList'),row=(txt,cls,score)=>{const li=document.createElement('li');li.textContent=txt;if(cls)li.className=cls;if(score!=null){const b=document.createElement('b');b.textContent=score;li.append(b)}return li};
  try{const f=encodeURIComponent(`igra="${igraKey()}"`),r=await api(`/collections/poedinki_muhi/records?perPage=5&sort=-raznost,sozdano&filter=${f}`);
    ol.replaceChildren(...r.items.map(it=>row(it.imya_pokaza||t('noName'),'',`${it.ty} : ${it.muha}`)));
    if(!r.items.length)ol.replaceChildren(row(t('empty'),'empty'))}
  catch(e){ol.replaceChildren(row(t('topFail')+e.message,'empty'))}}

// Муха моргает раз в 3–5 с на 130 мс (Рот 23.11): две картинки друг на друге, класс morg. Без движения — если человек его отключил.
export function morgat(){const ava=document.querySelector('.ava.fly');if(!ava||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const raz=()=>setTimeout(()=>{ava.classList.add('morg');setTimeout(()=>{ava.classList.remove('morg');raz()},130)},3000+Math.random()*2000);raz()}
