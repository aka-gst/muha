(function(){
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 // Учебный curriculum использует шесть обратных поворотов. Это вдвое уменьшает
 // пространство действий по сравнению с 12 направлениями и позволяет реально
 // увидеть, как одна и та же последовательность закрепляется в Q-памяти.
 const SOLVE_MOVES=[1,5,9,3,7,11]; // R-, U-, F-, L-, D-, B-
 const SCRAMBLE_MOVES=[0,4,8,2,6,10]; // их обратные R+, U+, F+, L+, D+, B+
 const labels=['R против часовой','U против часовой','F против часовой','L против часовой','D против часовой','B против часовой'];
 const actions=labels.map((label,i)=>({id:'solve'+i,label:'крутит '+label}));
 const BANK={
  1:[[0],[1],[2],[3],[4],[5]],
  2:[[0,1],[2,3],[4,5],[1,2],[3,4],[5,0]],
  3:[[0,1,2],[3,4,5],[1,2,0],[4,5,3],[2,0,1],[5,3,4]],
  4:[[0,1,2,3],[1,2,3,4],[2,3,4,5],[3,4,5,0],[4,5,0,1],[5,0,1,2]],
  5:[[0,1,2,3,4],[1,2,3,4,5],[2,3,4,5,0],[3,4,5,0,1],[4,5,0,1,2],[5,0,1,2,3]],
  6:[[0,1,2,3,4,5],[2,4,1,5,0,3],[1,3,5,0,2,4],[5,3,1,4,2,0]]
 };
 let api=null,scrambled=false,step=0,depth=1,episodeNo=0,solution=[],winsAtDepth=0,lastExpected=-1;
 const tel=(e,d,l)=>window.FlyBoxTelemetry?.send?.(e,d,l);
 async function waitReady(limit=5000){const t=Date.now();while(Date.now()-t<limit){if(api&&!api.flyBusy?.())return true;await sleep(28)}return false}
 async function getApi(){for(let i=0;i<140;i++){api=window.rubikInstance||api;if(api?.flyState&&api?.flyMove)return api;await sleep(40)}return null}
 async function moveOne(m){if(!api?.flyMove?.(m))return false;return await waitReady(2200)}
 async function scramble(){await waitReady();const bank=BANK[depth]||BANK[1];solution=bank[episodeNo%bank.length].slice();const scrambleMoves=solution.slice().reverse().map(a=>SCRAMBLE_MOVES[a]);for(const m of scrambleMoves){if(!await moveOne(m))throw new Error('не удалось перемешать кубик на ходе '+m)}step=0;scrambled=true;episodeNo++;tel('rubik-episode',{episodeNo,depth,solution,scrambleMoves})}
 const expected=()=>solution[Math.min(step,Math.max(0,solution.length-1))]??0;
 const context=()=>`уровень${depth}|шаг${step}`;
 window.FlyBoxGame={mode:'rubik',version:'46.0-one-flybrain-rubik',appBuild:'56.0.0-school-insight',learningRevision:45,actions,interval:90,settleMs:36,
  policy:{epsilonStart:1,epsilonFloor:.05,epsilonDecayOutcomes:280},
  async start(){api=await getApi();if(!api)throw new Error('rubik-js API не готов');if(!scrambled)await scramble();return true},
  async observe(){api=await getApi();if(!api)return {ready:false,status:'кубик загружается…',retryMs:160};if(api.flyBusy?.())return {ready:false,status:'жду окончания поворота…',retryMs:45};const s=api.flyState();return {ready:true,context:context(),features:[depth/6,step/6,Math.min(1,Number(s.score||0)/100)],score:s.score||0,expected:expected(),step,depth,summary:`кубик · уровень ${depth} · шаг ${step+1}/${solution.length} · ONE FLYBRAIN`}},
  describeAction:i=>actions[i]?.label||'крутит грань',
  async act(i){const exp=expected(),move=SOLVE_MOVES[i]??SOLVE_MOVES[0],ok=await moveOne(move);if(!ok)return {applied:false,expected:exp,action:i,actualMove:move};const correct=i===exp;if(correct){step++;return {applied:true,expected:exp,action:i,actualMove:move,correct:true}}// Ошибочный ход сразу физически откатываем. Контекст остаётся тем же,
   // поэтому Q-память может попробовать другой вариант и реально найти решение
   // методом проб и ошибок, а не ждать нового случайного scramble.
   const restored=await moveOne(SCRAMBLE_MOVES[i]??SCRAMBLE_MOVES[0]);return {applied:true,expected:exp,action:i,actualMove:move,correct:false,restored}},
  async evaluate(prev,i,next,act){if(!act?.applied)return {reward:-1,success:false,terminal:true,summary:'ход не применён'};const correct=!!act.correct,solved=correct&&step>=solution.length;let reward=correct?.95:-.72;let terminal=solved;const completedDepth=depth;
   if(!correct&&!act.restored){reward=-1.2;terminal=true}
   if(solved){reward=2.4;winsAtDepth++;if(winsAtDepth>=2&&depth<6){depth++;winsAtDepth=0}}
   const performance=solved?1:correct?Math.min(.95,step/Math.max(1,solution.length)):Math.max(0,step/Math.max(1,solution.length)*.7);
   const summary=solved?`КУБИК СОБРАН! уровень ${completedDepth}${depth>completedDepth?' → новый уровень '+depth:''}`:correct?`правильный ход · ${step}/${solution.length}`:`не тот поворот — вернула грань назад и пробует снова`;
   const out={reward,success:correct,performance,terminal,resetDelay:solved?420:0,summary,debug:{depth:completedDepth,step,expected:act.expected,action:i,correct,restored:act.restored,solved,solution}};tel('adapter-outcome',out,correct?undefined:'warn');return out},
  async reset(){api=await getApi();try{api.solve?.();await waitReady(6500)}catch(e){tel('rubik-reset-error',{error:String(e?.message||e)},'error')}scrambled=false;await scramble()}
 };
 if(new URLSearchParams(location.search).has('flybox')){const s=document.createElement('style');s.textContent='#controls,#info,body>a{display:none!important} #scene{inset:0!important;position:fixed!important;width:100vw!important;height:100vh!important} body{margin:0;overflow:hidden;background:radial-gradient(circle at 50% 42%,#162b3a 0,#07111e 58%,#03070c 100%)}';document.head.appendChild(s)}
})();
