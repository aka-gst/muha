// Страница «Муха против нейросети». Слева муха (мозг Project Brain v53) учится здесь же,
// справа — запись партий языковой модели через Local Agent Gateway.
import {NeonGame,WILD,BOMB,STONE} from './muha/neon-sim.mjs';
import {observe,getActions,policy,mode} from './muha/neon-env.mjs';
import {SENSORS_V2} from './muha/sensors-v2.mjs';
import {fightStart,flyMove,playerCanMove} from './muha/fight.mjs';
import {W as TW,H as TH,cells as tcells,canPlace as tcanPlace} from './muha/tet-sim.mjs';
import {tetFlyMove} from './muha/tet-env.mjs';
import {legalMoves} from './flybrain/lines-rules.mjs';
import {loadMB,newMBFly,mbMove,CAPTION as MB_CAPTION,proofHTML,MB_V} from './muha/mb-ui.mjs?v=4';
import {EVAL_SEEDS,summarize,arenaCriteria,newLearner,setNetwork,schoolVerdict,networkOf} from './muha/protocol.mjs';

const Q=new URLSearchParams(location.search);
const TEST=Q.has('test');
// Шары — те же, что в «Неон Линиях», и выбираются так же (game.js Линий: BALL_STYLES, poolOf, rollBalls): набор
// выпадает случайно при загрузке, один на все поля (свод, п.17а: это механика, не разнобой), и только из тех,
// что оставлены в панели Линий (?admin): у /lines/ и /muha/ одно хранилище сайта; пустой список — все наборы.
// Цвета, имена и наборы вписаны из game.js Линий скриптом pravka-shar.py. ?balls=glass|crystal|plasma — для проверок.
const BALL_SETS=["glass", "crystal", "plasma"],BALL_POOL_KEY="neon-lines-pool:balls";
const COLORS=["#ef4356", "#ffd13a", "#42d574", "#42aef5", "#bd67e8", "#ff70ad", "#ff9138"],COLOR_NAMES=["red", "yellow", "green", "blue", "violet", "pink", "orange"];
function ballPool(){let saved=[];try{saved=JSON.parse(localStorage.getItem(BALL_POOL_KEY)||'[]')}catch{}const allowed=BALL_SETS.filter(id=>saved.includes(id));return allowed.length?allowed:BALL_SETS}
{const pool=ballPool();document.body.dataset.ballStyle=BALL_SETS.includes(Q.get('balls'))?Q.get('balls'):pool[Math.floor(Math.random()*pool.length)]}
// Разметка шара — как ballTag в game.js Линий: элемент несёт только имя цвета, вид дают стили Линий (конец app.css).
function ballTag(v,fading){
  if(v==='W')return `<i class="ball wild${fading?' fading':''}"></i>`;
  if(v==='X')return '<i class="ball bomb"></i>';
  if(v==='S')return '<i class="ball stone"></i>';
  if(!COLOR_NAMES[v])console.warn('шар: неизвестное значение клетки',v);
  return `<i class="ball" data-colour="${COLOR_NAMES[v]}" style="--ball:${COLORS[v]}"></i>`;
}
const wildFading=g=>{const l=g.wildLeft();return l>0&&l<=2};
const SENSORS=Q.get('sensors')==='v52'?'v52':'v2';
const TRAIN_S=Math.min(60,Math.max(3,Number(Q.get('train'))||30));
const $=id=>document.getElementById(id);
const num=(n,d=1)=>Number(n).toLocaleString('ru-RU',{maximumFractionDigits:d});
const pack=b=>b.flat().map(v=>v===null?'.':v===WILD?'W':v===BOMB?'X':v===STONE?'S':String(v)).join('');
// Счётчик может не загрузиться (localhost, блокировщик) — тогда событие просто не уходит.
function track(name,data){if(TEST)return;try{window.umami?.track(name,data)}catch{}}
window.__muha={get school(){return run.school},get done(){return run.done},get showGames(){return fly.games},get state(){return run.state},get before(){return run.before},get after(){return run.after},get control(){return run.control}};

function boardView(el){
  const cells=[];
  for(let i=0;i<81;i++){const c=document.createElement('div');c.className='cell';el.appendChild(c);cells.push(c)}
  let prev='.'.repeat(81);
  const flash=(c,cls)=>{c.classList.remove(cls);void c.offsetWidth;c.classList.add(cls)};
  // Появление и сгорание — анимации Линий: классы born/clearing на клетке, как в game.js (новые шары держат
  // born 540 мс, линия горит 430 мс и только потом пустеет). Новая отрисовка клетки отменяет её таймер.
  const tick=c=>c.dataset.t=String((+c.dataset.t||0)+1);
  const put=(c,v,cls)=>{const t=tick(c);c.classList.remove('born','clearing');c.innerHTML=ballTag(v);
    if(cls){c.classList.add(cls);setTimeout(()=>{if(c.dataset.t!==t)return;c.classList.remove(cls);if(cls==='clearing')c.textContent=''},cls==='born'?540:430)}};
  return {
    get packed(){return prev},
    draw(p,{from=-1,to=-1,bad=-1,fading=false}={}){
      // Шар, который дошёл до клетки и тут же сгорел в линии (или бомба), сгорает в ней на виду, как в Линиях.
      const flew=from>=0&&to>=0&&p[to]==='.'&&prev[from]!=='.'?prev[from]:null;
      for(let i=0;i<81;i++){
        const c=cells[i],v=p[i],o=prev[i];
        if(v!==o||(i===to&&flew)){
          if(v!=='.')put(c,v,o==='.'&&i!==to?'born':'');
          else if(i===from){tick(c);c.classList.remove('born','clearing');c.textContent=''}
          else{put(c,i===to&&flew?flew:o,'clearing');flash(c,'burn')}
        }
        c.classList.toggle('from',i===from);c.classList.toggle('to',i===to);c.classList.toggle('bad',i===bad);
        if(v==='W')c.firstElementChild?.classList.toggle('fading',fading);
      }
      prev=p;
    },
    reset(p){for(const c of cells){tick(c);c.textContent='';c.className='cell'}prev='.'.repeat(81);this.draw(p)}
  };
}

// ── муха на поле: та же сеть, что учится в потоке, ходит без исследования ──
// Начальная сеть та же, что у потока до обучения (newLearner): на поле до нажатия — ровно «до».
const fly={L:newLearner(),game:null,view:boardView($('flyBoard')),restartAt:0,netAt:0,games:[]};
function setNet(L,net){if(!net)return;fly.netAt=run.state;setNetwork(L,net);sigilWeights(net)}

// ── сигил: 40 скрытых нейронов той же сети, что ходит на поле ──
// Узел — нейрон j: яркость от выученного веса к выходу |w2[j]| (до обучения медиана 0,12,
// после 260 партий 0,25, максимум до 0,63 — меряно 02.10), вспышка — его активация tanh(z)
// на ходе, который муха только что сделала. Хорды — звезда {40/13}, просто геометрия.
const SVGNS='http://www.w3.org/2000/svg',sig={nodes:[],chords:[],imp:new Array(40).fill(.3),act:new Array(40).fill(0)};
(function buildSigil(){
  const mk=(tag,attrs,parent)=>{const e=document.createElementNS(SVGNS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);parent.appendChild(e);return e};
  const P=(i,r)=>{const a=i/40*Math.PI*2-Math.PI/2;return [+(Math.cos(a)*r).toFixed(2),+(Math.sin(a)*r).toFixed(2)]};
  for(let i=0;i<40;i++){const[x1,y1]=P(i,99),[x2,y2]=P(i,i%5?103:108);mk('line',{class:'tick',x1,y1,x2,y2},$('ticks'))}
  for(let i=0;i<40;i++){const j=(i+13)%40,[x1,y1]=P(i,82),[x2,y2]=P(j,82);sig.chords.push({i,j,el:mk('line',{class:'chord',x1,y1,x2,y2,'stroke-opacity':.08},$('chords'))})}
  for(let i=0;i<40;i++){const[cx,cy]=P(i,82);sig.nodes.push(mk('circle',{class:'node',cx,cy,r:2.5,'fill-opacity':.3},$('nodes')))}
})();
function sigilWeights(net){for(let j=0;j<40;j++)sig.imp[j]=Math.min(1,Math.abs(net.w2[j])/.6);sigilDraw()}
function sigilFire(net,x){for(let j=0;j<40;j++){let z=Number(net.b1[j])||0;const row=net.w1[j];for(let i=0;i<x.length;i++)z+=(Number(row[i])||0)*x[i];sig.act[j]=Math.tanh(z)}sigilDraw()}
function sigilDraw(){
  for(let j=0;j<40;j++){const a=Math.abs(sig.act[j]),imp=sig.imp[j],n=sig.nodes[j];n.setAttribute('r',(1.8+imp*3+a*1.4).toFixed(2));n.setAttribute('fill-opacity',(.14+.86*Math.min(1,a*(.3+imp))).toFixed(3))}
  for(const c of sig.chords){const a=Math.min(Math.abs(sig.act[c.i]),Math.abs(sig.act[c.j])),imp=(sig.imp[c.i]+sig.imp[c.j])/2;c.el.setAttribute('stroke-opacity',(.05+.6*a*(.2+imp)).toFixed(3))}
}
function flyNewGame(){fly.game=new NeonGame((Math.random()*4294967295)>>>0);fly.gameNet=fly.netAt;fly.view.reset(pack(fly.game.board));$('flyScore').textContent='0'}
function flyStep(){
  const now=performance.now();
  if(!fly.game||fly.restartAt&&now>=fly.restartAt){fly.restartAt=0;flyNewGame();return}
  if(fly.restartAt)return;
  const g=fly.game,obs=observe(g);
  if(obs.terminal){fly.restartAt=now+1600;fly.games.push({score:g.score,net:fly.gameNet});return}
  const acts=getActions(obs,SENSORS),ch=fly.L.choose(mode,obs.features,obs.context,acts,{...policy,policyVariant:'learned',frozenEvaluation:true});
  const net=fly.L.state.modes[mode]?.network;if(net&&ch.stateVector&&ch.actionVector)sigilFire(net,ch.stateVector.concat(ch.actionVector));
  const a=ch.selectedAction,[fx,fy]=a.payload.from,[tx,ty]=a.payload.to;
  g.move(a.payload.from,a.payload.to);
  fly.view.draw(pack(g.board),{from:fy*9+fx,to:ty*9+tx,fading:wildFading(g)});
  $('flyScore').textContent=g.score;
}

// ── запись модели ──
const llm={data:null,g:0,i:-1,view:boardView($('llmBoard')),waitUntil:0};
const shortErr=e=>/нет пути/.test(e)?'нет пути':/занята/.test(e)?'клетка занята':/нет шара/.test(e)?'там нет шара':/камень/.test(e)?'это камень':/вне поля/.test(e)?'мимо поля':/JSON/.test(e)?'ответ не ход':e;
function llmStep(){
  const d=llm.data;if(!d||!d.games.length)return;
  const now=performance.now(),game=d.games[llm.g];
  if(llm.waitUntil){if(now<llm.waitUntil)return;llm.waitUntil=0;llm.g=(llm.g+1)%d.games.length;llm.i=-1;return}
  if(llm.i<0){llm.view.reset(game.start.b);llm.i=0;$('llmScore').textContent='0';$('llmState').textContent=`партия ${llm.g+1} из ${d.games.length}`;return}
  if(llm.i>=game.steps.length){$('llmState').textContent=game.forfeit?`сдалась: ${d.maxAttemptsPerTurn} незаконных подряд`:'поле заполнено';llm.waitUntil=now+2800;return}
  const st=game.steps[llm.i++],toI=st.to?st.to[1]*9+st.to[0]:-1;
  if(st.ok){llm.view.draw(st.b,{from:st.from[1]*9+st.from[0],to:toI});$('llmScore').textContent=st.s;$('llmState').textContent=`ход ${st.t+1} · думала ${num(st.ms/1000)} с`}
  else{llm.view.draw(llm.view.packed,{bad:toI>=0&&toI<81?toI:-1});$('llmState').textContent=`незаконно: ${shortErr(st.err)}`}
}
async function loadLlm(){
  try{const r=await fetch('zapis/llm.json?v=1');if(!r.ok)throw new Error(r.status);llm.data=await r.json()}
  catch(e){$('llmState').textContent='запись не загрузилась';console.warn('llm.json',e);return}
  const d=llm.data,s=d.summary;
  $('llmName').textContent=d.model.replace(':',' ');
  $('llmSub').textContent=`${d.params} параметров, запись ${d.date.split('-').reverse().join('.')}`;
  $('duelLlmHead').textContent=d.model;
  const seeds=d.games.map(g=>g.seed);
  $('llmWhy').innerHTML=`Языковая модель <b>${d.model}</b> на ${d.params} параметров так не умеет: не учится по ходу игры и путает правила — сдалась в ${s.forfeits} партиях из ${s.games} после ${d.maxAttemptsPerTurn} незаконных ходов подряд.`;
  $('llmHow').innerHTML=`<b>${d.model}</b> (${d.params} параметров) играла через <a href="https://github.com/aka-gst/local-agent-gateway">Local Agent Gateway</a> — OpenAI-протокол → Ollama на локальном компьютере, коммит шлюза <code>${(d.gateway.commit||'').slice(0,7)}</code>, <a href="https://aka-gst.github.io/local-agent-gateway/">отчёт его тестов</a>. Размышление выключено. Модель видит поле текстом, список шаров с координатами и список пустых клеток и отвечает ходом в JSON. Незаконный ход — ещё попытка, и он засчитывается; ${d.maxAttemptsPerTurn} незаконных подряд на одном ходу — партия окончена, ход за модель не делает никто. Запись ${d.date.split('-').reverse().join('.')}: ${d.games.length} партий на зёрнах ${Math.min(...seeds)}–${Math.max(...seeds)} — те же расклады, что первые ${d.games.length} замороженных партий мухи. Итог: в среднем <b>${num(s.meanScore)}</b> очков, медиана ${num(s.medianScore)}, ${num(s.invalidPerGame)} незаконных хода за партию, сдалась в ${s.forfeits} из ${s.games}, ${num(s.meanMsPerRequest/1000)} с на запрос.`;
  const same=d.others.filter(o=>o.model===d.model&&o.games);
  if(same.length)$('llmHow').innerHTML+=' '+same.map(o=>`Первый прогон той же модели с ${o.maxAttemptsPerTurn} попытками на ход: в среднем ${num(o.meanScore)} очков, ${num(o.invalidPerGame)} незаконных за партию, сдалась в ${o.forfeits} из ${o.games}.`).join(' ');
  const big=d.others.filter(o=>o.model!==d.model);
  if(big.length){const req=big.reduce((a,o)=>a+o.requests,0),over=big.reduce((a,o)=>a+o.windowOverflows,0),moves=big.reduce((a,o)=>a+o.movesMade,0),ms=big.reduce((a,o)=>a+o.meanMsPerRequest*o.requests,0)/Math.max(1,req);
    $('bigModel').innerHTML=`Почему не 8 миллиардов: первой пробовали <b>${big[0].model}</b> (${big[0].params}). Она размышляет всегда, и в окне Ollama по умолчанию (4096 токенов) размышление не уложилось ни разу: ${over} из ${req} запросов упёрлись в окно, ходов сделано — ${moves}, около ${Math.round(ms/60000)} мин на запрос. Поднять окно через OpenAI-протокол шлюза нельзя: параметр <code>num_ctx</code> до Ollama не доходит.`}
  $('rawLinks').innerHTML=[d.raw,...d.others.map(o=>o.raw),'zapis/llm.json'].map(u=>`<li><a href="${u}">${u}</a></li>`).join('');
  setInterval(llmStep,700);
}

// ── обучение: два потока, учёба и замер идут одновременно ──
const DEADLINE_MS=55000,SLOW=TEST?Math.min(16,Math.max(1,Number(Q.get('slow'))||1)):1;
const HALF=Math.ceil(EVAL_SEEDS.length/2);
const run={iq:[],state:'idle',attempt:0,workers:[],t0:0,before:null,control:null,after:null,parts:{},prog:{},curve:[],episodes:0,trainEl:0,trainMs:0,trained:null,done:null};
// Ход обучения — кольцо сигила (pathLength=100).
const bar=f=>{$('ringFill').setAttribute('stroke-dasharray',`${(Math.min(1,Math.max(0,f))*100).toFixed(1)} 100`)};
function drawCurve(){
  const c=run.curve,n=c.length;if(n<2){$('curveLine').setAttribute('points','');return}
  const k=Math.max(1,Math.round(n/60)),pts=[],win=20,sm=[];
  for(let i=0;i<n;i++){const a=c.slice(Math.max(0,i-win+1),i+1);sm.push(a.reduce((s,x)=>s+x,0)/a.length)}
  const max=Math.max(100,...sm);
  for(let i=0;i<n;i+=k)pts.push(`${(i/(n-1)*300).toFixed(1)},${(58-sm[i]/max*54).toFixed(1)}`);
  pts.push(`300,${(58-sm[n-1]/max*54).toFixed(1)}`);
  $('curveLine').setAttribute('points',pts.join(' '));
  $('curveNote').textContent=`очки в учебных партиях, скользящее среднее по 20 (сейчас ${num(sm[n-1],0)}; до ${num(max,0)}) — тут муха ещё пробует случайные ходы, поэтому это не замер, а градусник`;
}
function fail(e){
  console.warn('worker',e?.message||e);for(const w of run.workers)w.terminate();run.workers=[];
  run.state='idle';$('go').disabled=false;$('go').textContent='Посмотреть, как муха учится сама';
  $('phase').textContent='Что-то сломалось в расчёте. Обнови страницу и попробуй ещё раз.';
}
// Остановить идущую учёбу (матч начинает свою, с нуля). Ничего не теряется молча: подпись говорит, что случилось.
function stopRun(){if(run.state!=='running')return;for(const w of run.workers)w.terminate();run.workers=[];run.state='idle';$('go').disabled=false;$('go').textContent='Посмотреть, как муха учится сама';$('phase').textContent='Учёба «посмотреть» остановлена: муха учится в твоём матче.'}
// fromFight: учёба запущена партией против мухи — учиться почти всю минуту матча (55 с), а не 30.
// game: 'lines' — полный прогон с замерами для раздела ниже; 'tetcolor' — только учёба и «ум» для матча
// (раздел ниже про Линии, числа Тетколора туда не пишем).
function start(fromFight=false,game='lines'){
  if(run.state==='running')return;
  if(typeof Worker==='undefined'){$('phase').textContent='Этот браузер не умеет считать в фоне — муха здесь не научится.';return}
  Object.assign(run,{attempt:run.attempt+1,state:'running',t0:performance.now(),before:null,control:null,after:null,parts:{},sz:null,sl:null,school:null,prog:{},curve:[],episodes:0,trainEl:0,trainMs:fromFight?55000:TRAIN_S*1000,trained:null,done:null,iq:[],game,trainOnly:game!=='lines'});
  $('go').disabled=true;if(!run.trainOnly){$('before').textContent='—';$('after').textContent='—';$('facts').textContent='';$('badge').textContent='';$('badge').className='badge';$('duel').hidden=true;bar(0);drawCurve();$('curveNote').textContent='';$('flyState').textContent='учится · партия 0'}
  track('muha-start',{attempt:run.attempt,sensors:SENSORS,game});
  const mk=()=>{const w=new Worker(new URL('./muha/worker.js',import.meta.url),{type:'module'});w.onmessage=e=>onMsg(e.data);w.onerror=fail;return w};
  const base={sensors:SENSORS,slow:SLOW,game};
  if(run.trainOnly){const[wT]=run.workers=[mk()];wT.postMessage({...base,cmd:'train',trainMs:run.trainMs,startedMs:0,deadlineMs:fromFight?62000:DEADLINE_MS});tickButton();return}
  const[wT,wE]=run.workers=[mk(),mk()];
  wT.postMessage({...base,cmd:'train',trainMs:run.trainMs,startedMs:0,deadlineMs:fromFight?62000:DEADLINE_MS});
  wE.postMessage({...base,cmd:'school',job:'school-zero',variant:'zero'});
  wE.postMessage({...base,cmd:'eval',job:'before',variant:'learned',seeds:EVAL_SEEDS});
  wE.postMessage({...base,cmd:'eval',job:'control',variant:'zero',seeds:EVAL_SEEDS});
  tickButton();
}
function tickButton(){if(run.state!=='running')return;$('go').textContent=`УЧИТСЯ · ${Math.floor((performance.now()-run.t0)/1000)} с`;setTimeout(tickButton,250)}
function showPhase(){
  const p=run.prog,side=!run.before?` · рядом замер «до»: ${p.before?.i||0} из ${EVAL_SEEDS.length}`:!run.control?` · рядом контроль случайными ходами: ${p.control?.i||0} из ${EVAL_SEEDS.length}`:'';
  if(!run.trained){$('phase').textContent=`Учится: ${run.episodes} партий, ${Math.floor(run.trainEl/1000)} с из ${Math.round(run.trainMs/1000)}${side}`;bar(.85*Math.min(1,run.trainEl/run.trainMs));return}
  const done=(p['after-a']?.i||0)+(p['after-b']?.i||0);
  $('phase').textContent=`Замер «после»: партия ${done} из ${EVAL_SEEDS.length}, обучение выключено${side}`;bar(.85+.15*done/EVAL_SEEDS.length);
}
function onMsg(m){
  if(run.state!=='running')return;
  if(m.type==='progress'){run.prog[m.job]=m;showPhase()}
  else if(m.type==='tick'){run.episodes=m.episode;run.trainEl=m.elapsed;if(run.trainOnly)return;run.curve.push(...m.scores);$('flyState').textContent=`учится · партия ${m.episode}`;drawCurve();showPhase()}
  else if(m.type==='net'){const g=m.game||'lines';if(g==='lines')setNet(fly.L,m.net);else sigilWeights(m.net);if(fight.kind==='learning'&&fight.game===g&&(fight.state==='ready'||fight.state==='playing'))setNetwork(fight.L,m.net,g)}
  else if(m.type==='iq'){run.iq.push(m.value);fightIq()}
  else if(m.type==='trained'){
    if(run.trainOnly){run.trained=m;run.state='done';for(const w of run.workers)w.terminate();run.workers=[];$('go').disabled=false;$('go').textContent='Посмотреть, как муха учится сама';return}
    run.trained=m;setNet(fly.L,m.net);$('flyState').textContent='замер после обучения';
    const base={sensors:SENSORS,slow:SLOW,game:'lines',cmd:'eval',variant:'learned',net:m.net};
    run.workers[0].postMessage({...base,cmd:'school',job:'school-learned'});
    run.workers[0].postMessage({...base,job:'after-a',seeds:EVAL_SEEDS.slice(0,HALF)});
    run.workers[1].postMessage({...base,job:'after-b',seeds:EVAL_SEEDS.slice(HALF)});
    showPhase();
  }else if(m.type==='school'){
    if(m.job==='school-zero'){run.sz=m.r;$('before').textContent=`${Math.round(m.r.value*100)}%`}else run.sl=m.r;
    if(run.parts['after-a']&&run.parts['after-b']&&run.control&&run.sz&&run.sl)finish();
  }else if(m.type==='eval'){
    if(m.job==='before'){run.before=m.s;run.beforeMs=m.ms}
    else if(m.job==='control'){run.control=m.s}
    else{run.parts[m.job]=m.s}
    showPhase();
    if(run.parts['after-a']&&run.parts['after-b']&&run.control&&run.sz&&run.sl)finish();
  }
}
function finish(){
  const rows=[...run.parts['after-a'].rows,...run.parts['after-b'].rows].sort((a,b)=>a.seed-b.seed);
  const a=run.after={...summarize(rows),rows},b=run.before,z=run.control,c=arenaCriteria(z,a),sec=(performance.now()-run.t0)/1000,t=run.trained;
  run.state='done';for(const w of run.workers)w.terminate();run.workers=[];bar(1);
  const sg=$('sigil');sg.classList.remove('lit');void sg.getBoundingClientRect();sg.classList.add('lit');
  run.done={sec,trainSec:t.ms/1000,episodes:t.episodes,moves:t.moves,beforeSec:run.beforeMs/1000,tailEstimateSec:t.tailEstimateMs/1000};
  // Обученная муха начинает на поле новую партию с чистого листа.
  fly.netAt='final';fly.restartAt=performance.now();
  const sv=run.school=schoolVerdict(run.sz.value,run.sl.value);
  $('after').textContent=`${Math.round(sv.learned*100)}%`;
  $('badge').textContent=`${sv.badge} · ${sv.delta>0?'+':''}${sv.delta}`;$('badge').className=`badge ${sv.delta>3?'ok':sv.delta<-3?'bad':'warn'}`;
  $('facts').innerHTML=`В очках за партию (50 целых партий): наугад <b>${num(z.meanScore)}</b> → обученная <b>${num(a.meanScore)}</b>, необученная сеть ${num(b.meanScore)} · медиана ${num(z.medianScore)} → <b>${num(a.medianScore)}</b> · линий за партию ${num(z.meanLines,2)} → <b>${num(a.meanLines,2)}</b> · лучшая партия ${a.bestScore}`;
  const ok=Object.values(c).filter(Boolean).length,mark=v=>v?'✓':'✗';
  $('arenaLine').innerHTML=`Твой прогон по критериям арены против случайных ходов: <b>${ok} из 4</b> — среднее ${mark(c.meanScoreHigher)}, медиана ${mark(c.medianScoreHigher)}, линии ${mark(c.meanLinesNotLower)}, незаконные ${mark(c.invalidMovesNotWorse)}.`;
  $('go').disabled=false;$('go').textContent='Посмотреть ещё раз с нуля';
  $('phase').textContent=`Готово за ${num(sec,0)} с: учёба ${num(t.ms/1000,0)} с, ${t.episodes} учебных партий, ${t.moves.toLocaleString('ru-RU')} ходов. Муха на поле теперь ходит сама.`;
  $('flyState').textContent='обучена · играет сама';
  duel();
  track('muha-done',{attempt:run.attempt,sensors:SENSORS,schoolBefore:Math.round(sv.zero*100),schoolAfter:Math.round(sv.learned*100),before:b.meanScore,after:a.meanScore,control:z.meanScore,episodes:t.episodes,seconds:Math.round(sec)});
}
function duel(){
  const d=llm.data;if(!d||!run.after)return;
  const fl=new Map(run.after.rows.map(r=>[r.seed,r])),rows=d.games.filter(g=>fl.has(g.seed));if(!rows.length)return;
  let fs=0,ls=0,fw=0,lw=0;
  $('duelBody').innerHTML=rows.map(g=>{const f=fl.get(g.seed).score,l=g.score;fs+=f;ls+=l;if(f>l)fw++;else if(l>f)lw++;return `<tr><td>${g.seed}</td><td class="${f>l?'win':''}">${f}</td><td class="${l>f?'win':''}">${l}${g.forfeit?' · сдалась':''}</td></tr>`}).join('');
  $('duelSum').innerHTML=`В среднем на этих раскладах: муха <b>${num(fs/rows.length)}</b>, ${d.model} <b>${num(ls/rows.length)}</b>. Муха выиграла ${fw}, модель ${lw}, ничьих ${rows.length-fw-lw}.`;
  if(d.summary.school&&run.school)$('duelSum').innerHTML+=` По мере Школы Мухи (${d.summary.school.n} ходов с расклада ${rows[0].seed}): муха <b>${Math.round(run.school.learned*100)}%</b>, ${d.model} <b>${Math.round(d.summary.school.value*100)}%</b>.`;
  $('duel').hidden=false;
}

// ── поединок: ты против мухи, минута, ход за ходом ──
// Две игры на выбор: Неон Линии и Тетколор.
// Муха учится с нуля с твоего первого хода; без фоновых потоков — готовая (только для Линий).
const FIGHT_MS=(TEST&&Number(Q.get('fight'))>0?Math.min(60,Number(Q.get('fight'))):60)*1000;
const fight={state:'off',game:'lines',from:'begin',kind:'ready',who:'',L:null,player:null,fly:null,sel:-1,moves:0,flyMoves:0,flyDone:false,t0:0,ready:null,tp:null,gTimer:0,view:null,flyView:null};
// Какой мозг играет против тебя: 'net' — сеть 40 нейронов (учится в матче), 'mb-ready' — грибовидное тело мухи, обученное заранее,
// 'mb-scratch' — грибовидное тело с нуля, учится в фоне во время матча.
fight.brain='net';try{const b=localStorage.getItem('muha-brain');if(['net','mb-ready','mb-scratch'].includes(b))fight.brain=b}catch{}
const isMB=()=>fight.brain!=='net';
try{const g=localStorage.getItem('muha-game');if(g==='tetcolor'||g==='lines')fight.game=g}catch{}
const clock=ms=>{const s=Math.ceil(ms/1000);return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};
const fightMsg=t=>{$('fightMsg').textContent=t};
async function readyFly(){if(!fight.ready){const r=await fetch('muha/fly-ready.json?v=1');if(!r.ok)throw new Error(`fly-ready ${r.status}`);fight.ready=await r.json()}return fight.ready}
// Поле Тетколора 7×16: доска плюс падающая тройка поверх.
function tetView(el){
  el.textContent='';const cells=[];for(let i=0;i<TW*TH;i++){const c=document.createElement('div');c.className='cell';el.appendChild(c);cells.push(c)}
  let prev='';
  return {draw(board,piece){
    const v=board.flat().map(c=>c===null?'.':String(c));
    // Тень «куда ляжет»: тройка появляется над стаканом и первые ~2 с её не видно — тень видна сразу.
    if(piece){let gy=piece.y;while(tcanPlace(board,piece,piece.x,gy+1))gy++;
      if(gy>piece.y)for(const q of tcells(piece,piece.x,gy))if(q.y>=0&&q.y<TH&&v[q.y*TW+q.x]==='.')v[q.y*TW+q.x]='abcde'[q.c];
      for(const q of tcells(piece))if(q.y>=0&&q.y<TH)v[q.y*TW+q.x]=String(q.c)}
    const p=v.join('');
    for(let i=0;i<TW*TH;i++)if(p[i]!==prev[i]){const k='abcde'.indexOf(p[i]);cells[i].innerHTML=p[i]==='.'?'':k>=0?`<i class="blk ghost t${k}"></i>`:`<i class="blk t${p[i]}"></i>`}
    prev=p;
  },reset(board,piece){prev='';this.draw(board,piece)}};
}
function makeViews(){
  const tet=fight.game==='tetcolor';
  for(const id of['fightBoard','fightFlyBoard']){const el=$(id);el.classList.toggle('tet',tet);el.textContent=''}
  document.body.classList.toggle('tet',tet);$('leadGame').textContent=tet?'Тетколоре':'Неон Линии';
  fight.view=tet?tetView($('fightBoard')):boardView($('fightBoard'));fight.flyView=tet?tetView($('fightFlyBoard')):boardView($('fightFlyBoard'));
}
function drawBoards(){
  if(fight.game==='tetcolor'){fight.view.draw(fight.player.board,fight.state==='over'?null:fight.tp);fight.flyView.draw(fight.fly.board,null)}
  else{fight.view.reset(pack(fight.player.board));fight.flyView.reset(pack(fight.fly.board))}
}
// «Ум мухи» в арене: мера Школы её сети на первом ходу матча → сейчас; полоса — сейчас (до 50% — вся).
const pct=v=>v==null?'—':`${Math.round(v*100)}%`;
function fightIq(){
  if(isMB()){const m=fight.mbInfo||{};
    if(fight.brain==='mb-ready'){const d=m.trainGames;$('fightIq').textContent=d?`обучено: ${d} партий`:'загрузка…';$('fightIqFill').style.width=d?'100%':'0';return}
    if(fight.state==='ready'){$('fightIq').textContent='с твоего первого хода';$('fightIqFill').style.width='0';return}
    const ep=m.episode||0,rec=m.recent||[],avg=rec.length?Math.round(rec.reduce((a,b)=>a+b,0)/rec.length):null;
    $('fightIq').textContent=ep?`партий в голове: ${ep}${avg!=null?` · последние ${avg} очк.`:''}`:'просыпается…';$('fightIqFill').style.width=`${Math.min(100,(m.elapsed||0)/550).toFixed(0)}%`;return}
  if(fight.kind!=='learning'){$('fightIq').textContent=fight.kind==='ready'?'готовая, не учится':'—';$('fightIqFill').style.width='0';return}
  if(fight.state==='ready'){$('fightIq').textContent='с твоего первого хода';$('fightIqFill').style.width='0';return}
  const now=run.iq.at(-1)??null,start=fight.iqStart??run.iq[0]??null;
  if(start==null){$('fightIq').textContent='просыпается…';$('fightIqFill').style.width='0';return}
  $('fightIq').textContent=`${pct(start)} → ${pct(now)}`;$('fightIqFill').style.width=`${Math.min(100,(now||0)*200).toFixed(0)}%`;
}
function markSel(){if(fight.game!=='lines')return;[...$('fightBoard').children].forEach((c,i)=>c.classList.toggle('selected',i===fight.sel))}
function fightScores(){$('fightYou').textContent=fight.player.score;$('fightFly').textContent=fight.fly.score;$('fightMoves').textContent=fight.game==='tetcolor'?`тройка ${fight.moves}`:`ход ${fight.moves}`}
function showTabs(){for(const[id,g]of[['gameLines','lines'],['gameTet','tetcolor']]){const b=$(id);b.setAttribute('aria-selected',String(fight.game===g));b.classList.toggle('on',fight.game===g);b.disabled=fight.state==='playing'}}
async function fightOpen(from,game=fight.game){
  clearTimeout(fight.gTimer);fight.game=game;let net;stopMB();showBrain();
  if(isMB()){fightMsg('Загружаю мозг мухи…');try{const d=await loadMB();fight.mbInfo={trainGames:d.games[game==='tetcolor'?'tetcolor':'lines'].trainGames,loadMs:d.loadMs,bytes:d.bytes}}catch(e){console.warn(e);fightMsg('Мозг мухи не загрузился — обнови страницу.');return}
    fight.mbFly=newMBFly(game,{trained:fight.brain==='mb-ready'});fight.kind=fight.brain;
    fight.who=fight.brain==='mb-ready'?`грибовидное тело мухи, обученное на ${fight.mbInfo.trainGames} партиях`:'грибовидное тело мухи, которое училось с нуля во время партии';
    if(fight.brain==='mb-scratch'&&typeof Worker==='undefined'){fightMsg('Этот браузер не умеет учить в фоне — выбери «Мозг мухи · обучен».');return}
    net=networkOf(newLearner(game),game)}
  else
  // Муха учится прямо во время партии — с твоего первого хода, свежая, с нуля.
  // Без фоновых потоков учиться негде — тогда против тебя готовая муха (её надо загрузить: говорим об этом).
  if(typeof Worker!=='undefined'){net=networkOf(newLearner(game),game);fight.kind='learning';fight.who='муха, которая училась прямо во время партии';fight.iqStart=null;fight.iqEnd=null}
  else if(game==='lines'){fightMsg('Загружаю муху…');try{const r=await readyFly();net=r.network;fight.kind='ready';fight.who=`готовая муха: ${r.training.episodes} учебных партий`}catch(e){console.warn(e);fightMsg('Готовая муха не загрузилась — обнови страницу.');return}}
  else{fightMsg('Этот браузер не умеет учить муху в фоне — выбери Неон Линии.');return}
  fight.L=newLearner(game);setNetwork(fight.L,net,game);
  const seed=(Math.random()*4294967295)>>>0,g=fightStart(seed,from,game);
  Object.assign(fight,{state:'ready',from,player:g.player,fly:g.fly,sel:-1,moves:0,flyMoves:0,flyDone:false,t0:0,mbMs:[]});
  fight.tp=game==='tetcolor'?{...g.player.piece,colors:g.player.piece.colors.slice()}:null;
  makeViews();drawBoards();markSel();fightScores();showTabs();
  $('fightEnd').hidden=true;$('fightQuit').hidden=true;$('tetControls').hidden=game!=='tetcolor';
  $('fightClock').textContent=clock(FIGHT_MS);$('fightClock').parentElement.classList.remove('low');$('fightFlyWho').textContent=isMB()?'мозг мухи':fight.kind==='learning'?'муха':'готовая муха';fightIq();
  $('fightStartOpts').hidden=false;$('fightMiddle').textContent=from==='middle'?'Начать с начала':'Начать с середины игры';
  fightMsg(game==='tetcolor'?(from==='middle'?'Середина партии: стакан у вас один и тот же. ◀ ▶ — сдвиг, ⟳ — цвета, ⤓ — бросить.':`◀ ▶ — сдвиг, ⟳ — перекрутить цвета, ⤓ — бросить${matchMedia('(pointer:fine)').matches?' (или ← → ↑ и пробел)':''}. Минута пойдёт с первого нажатия.`)
    :(from==='middle'?'Середина партии: доска у вас одна и та же. Тапни шар, потом пустую клетку.':'Тапни шар, потом пустую клетку. Минута пойдёт с первого хода.'));
}
// Начало матча — первый ход (Линии) или первое нажатие (Тетколор): часы, учёба мухи с нуля, счётчик.
function beginMatch(){
  fight.state='playing';fight.t0=performance.now();tickFight();$('fightStartOpts').hidden=true;$('fightQuit').hidden=false;showTabs();showBrain();
  if(fight.kind==='mb-scratch')startMB();
  if(fight.kind==='learning'){stopRun();if(fight.game==='lines')fly.L=newLearner();fight.L=newLearner(fight.game);start(true,fight.game)}
  fightIq();track('fight-start',{from:fight.from,fly:fight.kind,game:fight.game});
  if(fight.game==='tetcolor')fight.gTimer=setTimeout(tetGravity,fight.player.gravityMs());
}
function tickFight(){
  if(fight.state!=='playing')return;
  const left=Math.max(0,FIGHT_MS-(performance.now()-fight.t0));
  $('fightClock').textContent=clock(left);$('fightClock').parentElement.classList.toggle('low',left<10000);
  if(left<=0){fightEnd('time');return}
  setTimeout(tickFight,200);
}
// ход мухи после твоего: ход за ходом
function flyAnswer(){
  if(fight.flyDone)return;
  if(isMB()){const tet=fight.game==='tetcolor',m=mbMove(fight.mbFly,fight.fly,fight.game);if(m){fight.flyMoves++;fight.mbMs.push(m.ms);
      if(tet)fight.flyView.draw(fight.fly.board,null);else fight.flyView.draw(pack(fight.fly.board),{from:m.from[1]*9+m.from[0],to:m.to[1]*9+m.to[0],fading:wildFading(fight.fly)})}
    if(!m||(tet?fight.fly.gameOver:!playerCanMove(fight.fly)))fight.flyDone=true;return}
  if(fight.game==='tetcolor'){const m=tetFlyMove(fight.L,fight.fly);if(m){fight.flyMoves++;fight.flyView.draw(fight.fly.board,null)}if(!m||fight.fly.gameOver)fight.flyDone=true;return}
  const m=flyMove(fight.L,fight.fly,SENSORS);if(m){fight.flyMoves++;fight.flyView.draw(pack(fight.fly.board),{from:m.from[1]*9+m.from[0],to:m.to[1]*9+m.to[0],fading:wildFading(fight.fly)})}if(!m||!playerCanMove(fight.fly))fight.flyDone=true;
}
function fightTap(i){
  if(fight.game!=='lines'||(fight.state!=='ready'&&fight.state!=='playing'))return;
  const g=fight.player,x=i%9,y=Math.floor(i/9),v=g.board[y][x];
  if(v!==null){if(v===STONE){fightMsg('Камень не двигается. Сожги линию рядом или взорви его бомбой.');return}fight.sel=i;markSel();fightMsg('Теперь тапни пустую клетку.');return}
  if(fight.sel<0){fightMsg('Сначала тапни шар.');return}
  const from=fight.sel,fx=from%9,fy=Math.floor(from/9);
  if(!g.findPath([fx,fy],[x,y])){fight.view.draw(pack(g.board),{bad:i});fightMsg('Туда нет пути по пустым клеткам.');return}
  const r=g.move([fx,fy],[x,y]);if(!r.applied)return;
  fight.sel=-1;markSel();fight.moves++;
  if(fight.state==='ready')beginMatch();
  fight.view.draw(pack(g.board),{from,to:i,fading:wildFading(g)});
  flyAnswer();fightScores();
  fightMsg(r.scoreDelta>0?`Линия! +${r.scoreDelta}`:fight.flyDone?'Поле мухи заполнилось — её счёт остановился. Доиграй минуту.':'Муха ответила своим ходом.');
  if(!playerCanMove(g))fightEnd('board');
}
// Тетколор: управление тройкой как в игре — сдвиг, перекрутить цвета, вниз на клетку, бросить.
function tetAct(a){
  if(fight.game!=='tetcolor'||(fight.state!=='ready'&&fight.state!=='playing'))return;
  if(fight.state==='ready')beginMatch();
  const g=fight.player,p=fight.tp;
  if(a==='left'||a==='right'){const d=a==='left'?-1:1;if(tcanPlace(g.board,p,p.x+d,p.y))p.x+=d}
  else if(a==='cycle')p.colors=[p.colors[1],p.colors[2],p.colors[0]];
  else if(a==='down'){if(tcanPlace(g.board,p,p.x,p.y+1))p.y++;else{tetLand();return}}
  else if(a==='drop'){while(tcanPlace(g.board,p,p.x,p.y+1))p.y++;tetLand();return}
  fight.view.draw(g.board,p);
}
function tetGravity(){
  if(fight.state!=='playing'||fight.game!=='tetcolor')return;
  const g=fight.player,p=fight.tp;
  if(tcanPlace(g.board,p,p.x,p.y+1)){p.y++;fight.view.draw(g.board,p)}else tetLand();
  if(fight.state==='playing')fight.gTimer=setTimeout(tetGravity,g.gravityMs());
}
function tetLand(){
  const g=fight.player,r=g.commit(fight.tp);if(!r.applied)return;
  fight.moves++;flyAnswer();fightScores();
  fightMsg(r.cascade>1?`Каскад ×${r.cascade}! +${r.scoreDelta}`:r.scoreDelta>0?`Сгорело! +${r.scoreDelta}`:fight.flyDone?'Стакан мухи переполнен — её счёт остановился. Доиграй минуту.':'Муха положила свою тройку.');
  if(g.gameOver){fight.view.draw(g.board,null);fightEnd('board');return}
  fight.tp={...g.piece,colors:g.piece.colors.slice()};fight.view.draw(g.board,fight.tp);
}
function fightEnd(reason){
  if(fight.state==='over'||fight.state==='off')return;
  clearTimeout(fight.gTimer);
  stopMB();const played=fight.state==='playing';fight.state='over';showBrain();fight.sel=-1;markSel();showTabs();
  const you=fight.player.score,fl=fight.fly.score,sec=fight.t0?Math.round((performance.now()-fight.t0)/1000):0,tet=fight.game==='tetcolor';
  $('fightVerdict').textContent=you>fl?`Ты сильнее мухи на ${you-fl}`:fl>you?`Муха сильнее на ${fl-you}`:'Ничья';
  fight.iqStart=fight.iqStart??run.iq[0]??null;fight.iqEnd=run.iq.at(-1)??null;
  const iqLine=fight.kind==='learning'&&fight.iqStart!=null?` Муха за матч поумнела: ${pct(fight.iqStart)} → ${pct(fight.iqEnd)} по мере Школы.`:'';
  $('fightDetail').textContent=`${reason==='time'?'Минута вышла':reason==='board'?(tet?'Твой стакан переполнен':'Твоё поле заполнилось'):'Поединок прерван'}: ты ${you}, муха ${fl}. ${tet?'Троек':'Ходов'} у каждого: ${fight.moves}${fight.flyDone?(tet?', но стакан мухи переполнился раньше':', но поле мухи заполнилось раньше'):''}. Против тебя — ${fight.who}.${iqLine}`;
  $('fightEnd').hidden=false;$('fightQuit').hidden=true;$('fightStartOpts').hidden=true;$('tetControls').hidden=true;
  $('fightEnd').scrollIntoView({block:'nearest',behavior:'smooth'});
  if(played)track('fight-end',{from:fight.from,fly:fight.kind,game:fight.game,you,flyScore:fl,moves:fight.moves,seconds:sec,reason,iqStart:Math.round((fight.iqStart??0)*100),iqEnd:Math.round((fight.iqEnd??0)*100)});
}
$('fightBoard').addEventListener('click',e=>{const c=e.target.closest('.cell');if(c)fightTap([...$('fightBoard').children].indexOf(c))});
for(const[id,a]of[['tetLeft','left'],['tetRight','right'],['tetCycle','cycle'],['tetDrop','drop']])$(id).addEventListener('click',()=>tetAct(a));
addEventListener('keydown',e=>{
  if(fight.game!=='tetcolor'||(fight.state!=='ready'&&fight.state!=='playing')||e.target.closest?.('input,textarea'))return;
  const map={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'cycle',ArrowDown:'down',' ':'drop'};if(!map[e.key])return;e.preventDefault();tetAct(map[e.key]);
});
// Выбор мозга-соперника (до первого хода).
const BRAINS=[['brainNet','net'],['brainMbReady','mb-ready'],['brainMbScratch','mb-scratch']];
function showBrain(){for(const[id,b]of BRAINS){const el=$(id);el.classList.toggle('on',fight.brain===b);el.setAttribute('aria-selected',String(fight.brain===b));el.disabled=fight.state==='playing'}
  document.body.classList.toggle('mb',isMB());document.body.dataset.brain=fight.brain;  $('leadNet').hidden=isMB();$('mbProofEnd').hidden=!isMB();$('leadMB').hidden=!isMB();$('mbProofOpen').hidden=!isMB()}
for(const[id,b]of BRAINS)$(id).addEventListener('click',()=>{if(fight.state==='playing')return;fight.brain=b;try{localStorage.setItem('muha-brain',b)}catch{}track('fight-brain',{brain:b});fightOpen('begin')});
// Учёба «с нуля» в фоне: веса приходят раз в 0,7 с, муха в поединке ходит текущими.
function startMB(){stopMB();const w=new Worker(new URL('./muha/mb-worker.js?v=2',import.meta.url),{type:'module'});fight.mbW=w;fight.mbInfo={...fight.mbInfo,episode:0,recent:[]};
  w.onmessage=e=>{const m=e.data;if(m.type!=='mbw'||fight.mbW!==w)return;fight.mbFly.w=m.w;Object.assign(fight.mbInfo,{episode:m.episode,elapsed:m.elapsed,recent:[...(fight.mbInfo.recent||[]),...(m.scores||[])].slice(-10)});fightIq()};
  w.onerror=fail;w.postMessage({cmd:'train',game:fight.game,ms:55000,v:MB_V})}
function stopMB(){if(fight.mbW){fight.mbW.terminate();fight.mbW=null}}
$('mbProofOpen').addEventListener('click',async()=>{try{await loadMB()}catch{return}$('mbProofBody').innerHTML=proofHTML(fight.game);$('mbProofTitle').textContent=`Доказательство · ${fight.game==='tetcolor'?'Тетколор':'Неон Линии'}`;$('mbProof').showModal();track('mb-proof',{game:fight.game})});
$('mbProofEnd').addEventListener('click',()=>$('mbProofOpen').click());
$('mbProofClose').addEventListener('click',()=>$('mbProof').close());
for(const[id,g]of[['gameLines','lines'],['gameTet','tetcolor']])$(id).addEventListener('click',()=>{
  if(fight.state==='playing')return;try{localStorage.setItem('muha-game',g)}catch{}fightOpen('begin',g);$('arena').scrollIntoView({block:'start'});
});
// Переключатель старта в арене до первого хода: с начала ↔ с середины.
$('fightMiddle').addEventListener('click',()=>fightOpen(fight.from==='middle'?'begin':'middle'));
$('fightAgainBegin').addEventListener('click',()=>{fightOpen('begin');$('arena').scrollIntoView({block:'start'})});
$('fightAgainMiddle').addEventListener('click',()=>{fightOpen('middle');$('arena').scrollIntoView({block:'start'})});
$('fightQuit').addEventListener('click',()=>{
  // Поединок идёт — выход обрывает его, спрашиваем (свод, п.29а); до первого хода и после итога — сразу.
  if(fight.state==='playing'&&confirm('Закончить матч? Он ещё идёт — результат пропадёт.'))fightEnd('quit');
});
window.__muha.fight=()=>({brain:fight.brain,mbMs:fight.mbMs||[],mbInfo:fight.mbInfo||null,tp:fight.tp?{x:fight.tp.x,y:fight.tp.y,colors:fight.tp.colors.join('')}:null,game:fight.game,iqStart:fight.iqStart,iqEnd:fight.iqEnd,iqNow:run.iq.at(-1)??null,state:fight.state,from:fight.from,kind:fight.kind,you:fight.player?.score,fly:fight.fly?.score,moves:fight.moves,flyMoves:fight.flyMoves,
  legal:(()=>{if(!fight.player||fight.game!=='lines')return null;const m=legalMoves(fight.player.board)[0];return m?[m.from[1]*9+m.from[0],m.to[1]*9+m.to[0]]:null})()});

// ── кнопки ──
// Один экран: вид «поединок» или «муха против нейросети», пояснения — в окне «?».
function setView(v){document.body.dataset.view=v;$('viewFight').setAttribute('aria-selected',String(v==='fight'));$('viewWatch').setAttribute('aria-selected',String(v==='watch'))}
$('viewFight').addEventListener('click',()=>setView('fight'));
$('viewWatch').addEventListener('click',()=>{
  // Матч идёт — уход к другому виду его обрывает: спрашиваем тем же вопросом, что «Закончить матч» (свод, п.29а).
  if(fight.state==='playing'){$('fightQuit').click();if(fight.state==='playing')return}
  setView('watch');
});
$('helpOpen').addEventListener('click',()=>{const d=$('help');if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','')});
$('helpClose').addEventListener('click',()=>{const d=$('help');if(typeof d.close==='function')d.close();else d.removeAttribute('open')});
$('help').addEventListener('click',e=>{if(e.target===$('help'))$('helpClose').click()});
$('go').addEventListener('click',()=>start(false));
$('home').addEventListener('click',e=>{
  // Пока муха учится, уход обрывает обучение — спрашиваем; до и после — уходим сразу (свод, п.29б).
  if(run.state==='running'&&!confirm('Выйти на сайт? Муха ещё учится — прогресс не сохранится.')){e.preventDefault();return}
  if(fight.state==='playing'&&!confirm('Выйти на сайт? Поединок идёт — прогресс не сохранится.')){e.preventDefault();return}
  track('exit-site',{phase:fight.state==='playing'?'fight':run.state});
});
let howSent=false;$('how').addEventListener('toggle',()=>{if($('how').open&&!howSent){howSent=true;track('details-open')}});

// ── подписи датчиков ──
$('sensorsList').innerHTML=(SENSORS==='v2'?SENSORS_V2:['x,y откуда /8','x,y куда /8','код цвета','соседи того же цвета /8','занятые соседи /8','длина хода /16','пустых клеток /81','близость к центру']).map(s=>`<li>${s}</li>`).join('');
$('sensorsNote').innerHTML=SENSORS==='v2'
  ?`Датчики хода — свои для этой страницы (v2): штатные датчики адаптера Неон Линий (v52 = v53) ряд не видят: с ними за 30 с мера Школы ставит «научилась» в 2 прогонах из 5 (+1…+8), в очках муха доходит до 13–32, медиана партии остаётся 0. С датчиками v2 — «научилась» в 6 из 6, +30…+38 (<code>SENSORS=v52 node tools/check-muha.mjs</code>). Сравнить можно самому: <a href="?sensors=v52">та же страница со штатными датчиками</a>. Датчики не советуют ход — у них нет весов; что важно, сеть узнаёт сама из награды. Проверка этого — число «до»: необученная сеть с этими датчиками играет на уровне случая.`
  :`Сейчас включены штатные датчики адаптера v52. <a href="?">Вернуть датчики v2</a>.`;
if(SENSORS==='v52')$('flyState').textContent='датчики v52 · ещё не училась';
$('phase').textContent=`«Просто посмотреть»: муха сыграет ${EVAL_SEEDS.length} партий до обучения, поучится ${TRAIN_S} секунд и сыграет те же ${EVAL_SEEDS.length} партий после — число ниже.`;

sigilWeights(networkOf(fly.L));bar(0);
fightOpen('begin');
// Модули загружены: выполнить тап, сделанный раньше (перехватчик в index.html).
window.__muhaReady=true;
if(window.__muhaEarly){const b=$(window.__muhaEarly);if(b){b.textContent=b.dataset.label||b.textContent;b.classList.remove('pending');b.click()}}
flyNewGame();
setInterval(()=>{if(!document.hidden)flyStep()},260);
loadLlm();

// Ссылка на поединок в настоящих играх — только если рядом есть его Линии (на сайте aka-gst.ru); в сборке для друга их нет.
fetch('/lines/',{method:'HEAD',cache:'no-store'}).then(r=>{if(r.ok)$('viewReal').hidden=false}).catch(()=>{});
