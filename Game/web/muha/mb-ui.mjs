// Грибовидное тело мухи в поединке: загрузка схемы и обученных весов, ход мухи, учёба «с нуля» в фоне, окно «доказать».
import {fromData,MBFly,wFromB64} from './mb-fly.mjs?v=2';import {TET,LINES} from './mb-noses.mjs?v=2';
import {act as tetAct} from './tet-env.mjs';import {act as linesAct} from './neon-env.mjs';
export const MB_V=3;
let DATA=null,MB=null;
export async function loadMB(){if(!DATA){const t0=performance.now();const r=await fetch(new URL(`./mb-data.json?v=${MB_V}`,import.meta.url));if(!r.ok)throw new Error(`mb-data ${r.status}`);
  const txt=await r.text();DATA=JSON.parse(txt);MB=fromData(DATA.circuit);DATA.loadMs=performance.now()-t0;DATA.bytes=txt.length}return DATA}
export const gameKey=g=>g==='tetcolor'?'tetcolor':'lines';
// Уровни обученной (Сергей 27.11): та же муха после меньшего числа партий — веса снимков лежат рядом, грузятся при выборе.
// Последний уровень — веса из mb-data.json (полное обучение). Числа — медиана поединка на 200 зёрнах (tools/urovni-obuchennosti.mjs).
export const UROVNI={lines:[{k:1,partiy:100,median:80},{k:2,partiy:300,median:150}],tetcolor:[{k:1,partiy:1,median:1036}]};
export const urovniIgry=game=>[...UROVNI[gameKey(game)],{k:UROVNI[gameKey(game)].length+1,partiy:DATA?.games[gameKey(game)].trainGames,median:DATA?.games[gameKey(game)].proof.sila.obuchennaya.median,polnaya:true}];
const VESA={};
export async function loadUroven(game,k){const key=`${gameKey(game)}-${k}`;if(!VESA[key]){const r=await fetch(new URL(`./urovni/${key}.json?v=1`,import.meta.url));
  if(!r.ok)throw new Error(`уровень ${key}: ${r.status}`);VESA[key]=wFromB64((await r.json()).weights)}return VESA[key]}
export function newMBFly(game,{trained,weights}){const N=game==='tetcolor'?TET:LINES,f=new MBFly(MB,{channels:N.channels,seed:(Math.random()*1e9)>>>0});
  if(weights)f.w=weights.slice();else if(trained)f.w=wFromB64(DATA.games[gameKey(game)].weights).slice();return f}
// Сила мухи для строки над полем: из mb-data.json (proof.sila — медиана очков за минуту, 200 раскладов, которых муха не видела).
export function flyStrength(game,sila){const g=DATA.games[gameKey(game)],m=g.proof.sila;if(!m)throw new Error('нет замера силы');
  return sila==='obuchennaya'?{trainGames:g.trainGames,median:m.obuchennaya.median}:{trainGames:0,median:m.novorozhdennaya.median}}
// Ход мухи: «нюхает» каждый вариант, берёт лучшую валентность (без учёбы, как в проверке). Возвращает {from,to} для Линий.
export function mbMove(fly,game,kind){const N=kind==='tetcolor'?TET:LINES,opts=N.options(game);if(!opts.length)return null;
  const t0=performance.now();let best=-Infinity,ix=[];
  opts.forEach((o,i)=>{const v=fly.value(fly.code(o.channels));if(v>best+1e-12){best=v;ix=[i]}else if(Math.abs(v-best)<=1e-12)ix.push(i)});
  const o=opts[ix[Math.floor(Math.random()*ix.length)]],ms=performance.now()-t0;
  if(kind==='tetcolor'){tetAct(game,o.action);return {ms,n:opts.length}}
  linesAct(game,o.action);return {from:o.action.payload.from,to:o.action.payload.to,ms,n:opts.length}}
export const CAPTION='Играет грибовидное тело настоящей мухи: 4 064 клетки Кеньона из коннектома MaleCNS, учатся только синапсы памяти (дофамин). Проводка от носа тут почти случайна — так и в природе.';
const f0=x=>Math.round(x).toLocaleString('ru-RU');
// Окно «доказать»: числа из прогонов (Node), не пересчитываются здесь.
export function proofHTML(game){const g=DATA.games[gameKey(game)],p=g.proof,name=game==='tetcolor'?'Тетколор':'Неон Линии',unit=game==='tetcolor'?'очки за 300 троек':'очки за партию (до 300 ходов)';
  const row=(a,b,c='')=>`<tr${c?` class="${c}"`:''}><td>${a}</td><td>${b}</td></tr>`,ms=x=>`${f0(x.mean)} <small>± ${f0(x.se)}</small>`;
  return `<p class="proof-caption">${CAPTION}</p><p class="proof-lead">${name}: ${p.evalGames} проверочных партий на одних и тех же раскладах, синапсы заморожены. Мера — ${unit}.</p>
  <h3>До → после</h3><table>${row('случайные ходы',ms(p.random))}${row('муха до обучения (синапсы как в коннектоме)',ms(p.naive))}${row(`муха после ${g.trainGames} учебных партий`,ms(p.trained),'hi')}</table>
  <h3>Что именно выучено</h3><table>${row('перепаять нос (запахи на другие PN)',ms(p.noseRewired))}${row('перемешать выученные синапсы',ms(p.learnedShuffled))}${row('отключить дофамин',p.dopamineBlocked.same?'синапсы не меняются':'меняются (!)')}</table>
  ${p.minute?`<h3>За минуту (${p.minute.moves} ходов — темп его игры)</h3><table>${row('муха, медиана очков',f0(p.minute.flyMedian),'hi')}${row('случайные ходы, медиана очков',f0(p.minute.randomMedian))}</table><p class="proof-src">${p.minute.games} раскладов, которых муха при обучении не видела.</p>`:''}
  <h3>Настоящая проводка против перемешанной</h3><table>${row('настоящая PN→KC, обучена',ms(p.trained200||p.trained),'hi')}${row('перемешанная PN→KC, обучена так же',ms(p.shufPNKCtrained))}</table>${p.trained200&&g.trainGames>200?'<p class="proof-src">Это сравнение — при одинаковом обучении, 200 партий у обеих; нынешняя муха училась дольше.</p>':''}
  <p class="proof-note">Разница в пределах шума: грибовидное тело учит и со случайной проводкой от носа — в природе она тоже почти случайна. Знание — в том, <b>какие</b> синапсы памяти изменились: перемешай их или перепаяй нос — и выученное пропадает.</p>
  <p class="proof-src">Прогоны 21.11.2026 в Node, зёрна партий фиксированы. Сырые числа — brain/konnektom/reports-k.</p>`}
