// Вычислитель мухи в отдельном потоке. Страница заводит два таких потока:
//   поток «учёба» — сразу учится, по готовности отдаёт сеть и считает половину замера «после»;
//   поток «замер» — пока первый учится, меряет «до» (необученная сеть) и контроль (случайные
//   ходы), потом вторую половину «после».
// Так замеры не съедают время учёбы: на медленном телефоне (Safari симулятора под нагрузкой,
// 02.10) последовательный порядок оставлял на учёбу 6 с из 30, и «после» вышло ниже «до».
// Что меряется, от разбиения не зависит: замороженная сеть на тех же зёрнах ходит одинаково.
import {evaluate,train,newLearner,networkOf,setNetwork,schoolProof} from './protocol.mjs';

let L=null,slow=1,lastT=0;
const MIN_EPISODES=40;
// Стенд медленного телефона (только с ?test): после каждой партии ждём ещё (slow−1) её
// длительностей. CDP замедлять потоки Web Worker не умеет — проверено 02.10.
const lag=()=>{const t=performance.now();if(slow>1){const until=t+(slow-1)*(t-lastT);while(performance.now()<until){}}lastT=performance.now()};

onmessage=e=>{
  const m=e.data||{};slow=m.slow||1;const game=m.game||'lines';
  if(m.cmd==='eval'){
    const learner=newLearner(game);if(m.net)setNetwork(learner,m.net,game);
    let lastPost=0;lastT=performance.now();const t0=lastT;
    const s=evaluate(learner,m.variant,{game,seeds:m.seeds,sensors:m.sensors,onGame:(i,n)=>{lag();const t=performance.now();if(t-lastPost>150||i===n){lastPost=t;postMessage({type:'progress',job:m.job,i,n})}}});
    postMessage({type:'eval',job:m.job,s,ms:performance.now()-t0,net:m.job==='before'?networkOf(learner,game):undefined});
  }else if(m.cmd==='school'){
    // Проверка Школы Мухи v53: 30 замороженных ходов (ZERO или LEARNED с переданной сетью).
    const learner=newLearner(game);if(m.net)setNetwork(learner,m.net,game);
    const t0=performance.now(),r=schoolProof(learner,m.variant,{game,sensors:m.sensors});lag();
    postMessage({type:'school',job:m.job,r,ms:performance.now()-t0});
  }else if(m.cmd==='train'){
    L=newLearner(game);const t0=performance.now();
    // Срок: число «после» не позже deadlineMs от нажатия. Хвост — половина замера «после»
    // (25 партий на поток): ход замера стоит ~0,4–0,5 учебного, партии обученной мухи
    // в ~1,2 раза длиннее учебных (trash/ratio.mjs, 02.10). Берём с запасом.
    let tail=0;const recentMoves=[];
    // Меньше 40 партий не учимся даже ценой срока: с ×12 после 40 партий худший из 6 прогонов —
    // 250 очков, после 1 партии муха не учится вовсе (при высокой нагрузке на компьютер 103 срок съел
    // учёбу до одной партии, и вышло «12,5 → 9,8»). Опоздать лучше, чем показать необученную.
    const shouldStop=({elapsed,moves,episodes})=>{if(!moves)return false;const avg=recentMoves.length?recentMoves.reduce((a,b)=>a+b,0)/recentMoves.length:30;tail=25*avg*1.3*(elapsed/moves)*0.6;return episodes>=MIN_EPISODES&&m.startedMs+elapsed+tail>=m.deadlineMs};
    // «Ум мухи» для партии против неё: мера Школы v53 текущей сети (30 замороженных ходов, ~10–100 мс)
    // в начале учёбы и раз в 3 с — чтобы игрок видел, как она умнеет по ходу матча.
    const iq=()=>postMessage({type:'iq',game,value:schoolProof(L,'learned',{game,sensors:m.sensors}).value,elapsed:performance.now()-t0});
    iq();let lastIq=performance.now();
    let lastNet=0,lastTick=0;const recent=[];lastT=t0;
    const tr=train(L,{game,ms:m.trainMs,sensors:m.sensors,shouldStop,onEpisode:ep=>{
      lag();recent.push(ep.score);recentMoves.push(ep.moves);if(recentMoves.length>20)recentMoves.shift();
      const t=performance.now();
      if(t-lastTick>150){lastTick=t;postMessage({type:'tick',episode:ep.episode,elapsed:t-t0,trainMs:m.trainMs,scores:recent.splice(0)})}
      if(t-lastNet>700){lastNet=t;postMessage({type:'net',game,net:networkOf(L,game)})}
      if(t-lastIq>3000){lastIq=t;iq()}
    }});
    iq();
    if(recent.length)postMessage({type:'tick',episode:tr.episodes,elapsed:tr.ms,trainMs:m.trainMs,scores:recent.splice(0)});
    postMessage({type:'trained',game,net:networkOf(L,game),episodes:tr.episodes,moves:tr.moves,ms:tr.ms,tailEstimateMs:tail});
  }
};
