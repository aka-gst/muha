(()=>{
 const script=document.currentScript;const u=new URL(script?.src||location.href);const mode=u.searchParams.get('mode')||'ext-game',profile=u.searchParams.get('profile')||'generic';
 const pageId=(crypto?.randomUUID?.()||Math.random().toString(36).slice(2));
 const auto=window.__FlyBoxAutoProfile||{};
 const bridge=window.FlyBoxBridge;
 if(bridge&&typeof bridge.observe==='function'&&typeof bridge.act==='function'){
  const bridgeActions=Array.isArray(bridge.actions)&&bridge.actions.length?bridge.actions.map((a,i)=>typeof a==='object'?{...a,id:a.id||String(i),label:a.label||a.id||`action ${i}`}:{id:String(a),label:String(a)}):[];
  if(bridgeActions.length){
   window.FlyBoxGame={mode,version:'49.0-game-adapter-sdk-v2',appBuild:'56.0.0-school-insight',learningRevision:Number(bridge.learningRevision)||49,profile:'bridge-v2',actions:bridgeActions,interval:Number(bridge.interval)||120,settleMs:Number(bridge.settleMs)||30,policy:{epsilonStart:1,epsilonFloor:.05,epsilonDecayOutcomes:Math.max(100,Number(bridge.epsilonDecayOutcomes)||500)},
    async start(meta){const r=await bridge.start?.(meta);telemetry('adapter-v2-start',{title:document.title,actions:bridgeActions.map(x=>x.id)});return r??{ok:true,source:'FlyBoxBridge-v2'}},
    async observe(meta){const r=await bridge.observe(meta);telemetry('adapter-v2-observe',{decisionId:meta?.id,context:r?.context||'',summary:r?.summary||''});return r},
    async act(i,meta){const r=await bridge.act(i,meta);telemetry('adapter-v2-action',{decisionId:meta?.id,action:i,actionId:bridgeActions[i]?.id});return r??{applied:true}},
    async evaluate(prev,i,next,act,meta){const r=typeof bridge.evaluate==='function'?await bridge.evaluate(prev,i,next,act,meta):{reward:0,success:false,performance:0,terminal:!!next?.terminal,summary:'Bridge v2: evaluate() не задан'};telemetry('adapter-v2-outcome',{decisionId:meta?.id,...r});return r},
    async reset(meta){return await bridge.reset?.(meta)},setPolicyMode(m){return bridge.setPolicyMode?.(m)??m},describeAction(i){return bridgeActions[i]?.label||String(i)},async unlockAudio(){return await bridge.unlockAudio?.()??true}};
   telemetry('adapter-v2-ready',{profile:'bridge-v2',mode,actions:bridgeActions.map(x=>x.id),title:document.title});return;
  }
 }

 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function telemetry(event,data={},level){try{const payload={__flyboxTelemetry:1,event,mode,pageId,level,data};if(parent&&parent!==window&&typeof parent.__FlyBoxReceiveTelemetry==='function')parent.__FlyBoxReceiveTelemetry(payload);else parent?.postMessage?.(payload,location.origin)}catch{}}
 function biggestCanvas(){return [...document.querySelectorAll('canvas')].sort((a,b)=>(b.width*b.height)-(a.width*a.height))[0]||null}
 function focusGame(){const c=biggestCanvas();try{c?.focus?.();document.body?.focus?.()}catch{}}
 function dispatchKey(key,code=key){const target=biggestCanvas()||document.activeElement||document.body||document,kc=({ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40,Space:32,Enter:13})[code]||0,opts={key,code,bubbles:true,cancelable:true,composed:true};for(const type of ['keydown','keyup']){for(const t of [target,document,window]){try{const ev=new KeyboardEvent(type,opts);if(kc){try{Object.defineProperty(ev,'keyCode',{get:()=>kc});Object.defineProperty(ev,'which',{get:()=>kc})}catch{}}t.dispatchEvent(ev)}catch{}}}}
 function maybeStart(){const candidates=[...document.querySelectorAll('button,[role="button"],a')];const b=candidates.find(x=>/^(start|play|начать|играть|старт)$/i.test(String(x.textContent||'').trim()));try{b?.click?.()}catch{}}
 function metricSnapshot(){
  const out={};const rx=/(score|points?|lines?|coins?|level|progress|distance|kills?|lives?|life|health|hp|energy)/i;let seen=0;
  for(const el of document.querySelectorAll('[id],[class]')){if(seen>80)break;const name=`${el.id||''} ${typeof el.className==='string'?el.className:''}`.trim();if(!rx.test(name))continue;const txt=String(el.textContent||'').trim().slice(0,120),m=txt.match(/-?\d+(?:[.,]\d+)?/);if(!m)continue;const key=(name.match(rx)?.[1]||name.split(/\s+/)[0]||'metric').toLowerCase(),v=Number(m[0].replace(',','.'));if(Number.isFinite(v)&&out[key]===undefined){out[key]=v;seen++}}
  try{for(let i=0;i<localStorage.length&&seen<100;i++){const k=localStorage.key(i);if(!k||!rx.test(k)||out[k]!=null)continue;const v=Number(localStorage.getItem(k));if(Number.isFinite(v)){out[k.toLowerCase()]=v;seen++}}}catch{}
  const body=String(document.body?.innerText||'').slice(0,5000);out.__terminal=/game\s*over|you\s*(won|win|lost|lose)|victory|defeat|побед|проигр|конец\s*игр/i.test(body);return out;
 }
 function snapshot(){
  const c=biggestCanvas();if(!c){const metrics=metricSnapshot(),vals=Object.entries(metrics).filter(([k,v])=>k!=='__terminal'&&Number.isFinite(Number(v))).slice(0,8).map(([,v])=>Math.tanh(Number(v)/100));return {ready:true,canvas:false,features:[Math.min(1,document.body?.innerText?.length/10000||0),document.querySelectorAll('*').length/1000,...vals],context:'dom',summary:'generic DOM mode',metrics,terminal:!!metrics.__terminal}};
  const w=Math.max(1,c.width||c.clientWidth||1),h=Math.max(1,c.height||c.clientHeight||1),ctx=c.getContext?.('2d',{willReadFrequently:true});
  if(!ctx)return {ready:true,canvas:true,features:[0,0],context:'canvas-no2d',summary:`canvas ${w}×${h}`};
  try{
   const cols=12,rows=18,sx=w/cols,sy=h/rows,features=[],lum=[];let sum=0,sum2=0;
   for(let ry=0;ry<rows;ry++)for(let rx=0;rx<cols;rx++){
    const x=Math.min(w-1,Math.floor((rx+.5)*sx)),y=Math.min(h-1,Math.floor((ry+.5)*sy));const p=ctx.getImageData(x,y,1,1).data;const l=(p[0]+p[1]+p[2])/(255*3);lum.push(l);sum+=l;sum2+=l*l;
   }
   const avg=sum/lum.length,varr=Math.max(0,sum2/lum.length-avg*avg),corner=[lum[0],lum[cols-1],lum[(rows-1)*cols],lum[rows*cols-1]],bg=corner.reduce((a,b)=>a+b,0)/corner.length;
   const occ=lum.map(v=>Math.abs(v-bg)>.12?1:0);const density=occ.reduce((a,b)=>a+b,0)/occ.length;let first=rows,fullRows=0;
   for(let ry=0;ry<rows;ry++){let n=0;for(let rx=0;rx<cols;rx++)n+=occ[ry*cols+rx];if(n>1&&first===rows)first=ry;if(n>=Math.floor(cols*.8))fullRows++}
   const height=first===rows?0:1-first/rows;
   for(let ry=0;ry<rows;ry+=3)for(let rx=0;rx<cols;rx+=2)features.push(lum[ry*cols+rx]);features.push(avg,varr*4,density,height,fullRows/4);
   const context=`d${Math.round(density*6)}|h${Math.round(height*6)}|r${Math.min(3,fullRows)}`;
   const metrics=metricSnapshot();for(const [k,v] of Object.entries(metrics).filter(([k,v])=>k!=='__terminal'&&Number.isFinite(Number(v))).slice(0,8))features.push(Math.tanh(Number(v)/100));return {ready:true,canvas:true,features,context,summary:`visual · density ${Math.round(density*100)}% · height ${Math.round(height*100)}%`,visual:{density,height,fullRows,avg,varr},metrics,terminal:!!metrics.__terminal};
  }catch(e){return {ready:true,canvas:true,features:[0,0],context:'canvas-tainted',summary:'canvas visual read blocked',visual:null,error:String(e?.message||e)}}
 }
 function visualDelta(a,b){const A=a?.features||[],B=b?.features||[];let d=0,n=Math.min(A.length,B.length);for(let i=0;i<n;i++)d+=Math.abs((Number(B[i])||0)-(Number(A[i])||0));return n?d/n:0}
 const tetrisActions=[
  {id:'left',label:'влево',key:'ArrowLeft',code:'ArrowLeft'},
  {id:'right',label:'вправо',key:'ArrowRight',code:'ArrowRight'},
  {id:'rotate',label:'поворот',key:'ArrowUp',code:'ArrowUp'},
  {id:'down',label:'вниз',key:'ArrowDown',code:'ArrowDown'},
  {id:'drop',label:'сбросить фигуру',key:' ',code:'Space'}
 ];
 const genericActions=[
  {id:'left',label:'влево',key:'ArrowLeft',code:'ArrowLeft'},
  {id:'right',label:'вправо',key:'ArrowRight',code:'ArrowRight'},
  {id:'up',label:'вверх',key:'ArrowUp',code:'ArrowUp'},
  {id:'down',label:'вниз',key:'ArrowDown',code:'ArrowDown'},
  {id:'space',label:'действие / Space',key:' ',code:'Space'},
  {id:'enter',label:'Enter',key:'Enter',code:'Enter'}
 ];
 const inferred=Array.isArray(auto.keys)&&auto.keys.length?auto.keys.slice(0,12).map((a,i)=>({id:a.id||`auto${i}`,label:a.label||a.code||a.key||`action ${i}`,key:a.key??a.code??'',code:a.code||a.key||''})):[];
 const actions=profile==='tetris'?tetrisActions:(inferred.length?inferred:genericActions);
 function domActionCandidates(){
  if(profile==='tetris')return [];
  const out=[];let idx=0;
  for(const el of document.querySelectorAll('button,[role="button"],[data-action],[data-key]')){
   if(idx>=12)break;const r=el.getBoundingClientRect?.();if(r&&(r.width<4||r.height<4))continue;const text=String(el.textContent||el.getAttribute?.('aria-label')||el.getAttribute?.('title')||el.id||'').trim().replace(/\s+/g,' ').slice(0,50);if(!text||/^(debug|settings?|about|credits?|mute|sound|volume)$/i.test(text))continue;
   const token=`fb-${pageId}-${idx++}`;try{el.setAttribute('data-flybox-action-id',token)}catch{}out.push({id:`click:${text.toLowerCase().replace(/[^a-z0-9а-яё]+/gi,'-').slice(0,30)||idx}`,label:`клик: ${text}`,kind:'click',token});
  }
  return out;
 }
 function availableActions(){const clicks=domActionCandidates(),merged=[...actions,...clicks],seen=new Set();return merged.filter(a=>{const k=a.id||a.label;if(seen.has(k))return false;seen.add(k);return true}).slice(0,16)}
 let runtimeRewardProof=profile==='tetris',rewardProofEmitted=false;
 window.FlyBoxGame={
  mode,version:'49.0-runtime-proof',appBuild:'56.0.0-school-insight',learningRevision:49,profile,actions,interval:profile==='tetris'?420:520,settleMs:profile==='tetris'?110:180,learningEnabled:!auto.policyRisk,hiddenPolicyRisk:!!auto.policyRisk,autoProfile:auto,
  policy:{epsilonStart:1,epsilonFloor:.05,epsilonDecayOutcomes:360},
  async getActions(){return availableActions()},
  async start(){focusGame();maybeStart();await sleep(120);const evidenceClass=profile==='tetris'?'tetris-visual':(auto.learningReady?'auto-reward-draft':'visual-experimental');telemetry('external-game-start',{profile,title:document.title,canvas:!!biggestCanvas(),evidenceClass,autoConfidence:auto.confidence||0,learningReady:!!auto.learningReady,policyRisk:!!auto.policyRisk});return {ok:true,profile,evidenceClass,autoProfile:auto,hiddenPolicyRisk:!!auto.policyRisk}},
  async observe(meta){const s=snapshot();telemetry('external-observe',{decisionId:meta?.id,profile,context:s.context,summary:s.summary});return s},
  async act(i,meta){const a=meta?.selectedAction||availableActions()[i]||actions[i]||actions[0];focusGame();if(a?.kind==='click'){const el=document.querySelector(`[data-flybox-action-id="${String(a.token||'').replace(/"/g,'')}"]`);if(!el)return {applied:false,action:i,reason:'click target disappeared'};try{el.click()}catch{return {applied:false,action:i,reason:'click failed'}}telemetry('external-action',{decisionId:meta?.id,action:i,actionId:a.id,label:a.label,kind:'click'});return {applied:true,action:i,kind:'click',label:a.label}}dispatchKey(a.key,a.code);telemetry('external-action',{decisionId:meta?.id,action:i,actionId:a.id,label:a.label,kind:'key'});return {applied:true,action:i,key:a.key,kind:'key'}},
  async evaluate(prev,i,next,act,meta){
   const d=visualDelta(prev,next);let reward=clamp((d-.015)*1.7,-.08,.18),success=d>.045,performance=clamp(d*4,0,1),summary=success?'экран игры изменился':'нет заметного изменения',terminal=!!next?.terminal;
   const pm=prev?.metrics||{},nm=next?.metrics||{};let metricEvidence=false;
   for(const k of new Set([...Object.keys(pm),...Object.keys(nm)])){if(k==='__terminal')continue;const a=Number(pm[k]),b=Number(nm[k]);if(!Number.isFinite(a)||!Number.isFinite(b)||a===b)continue;const name=String(k).toLowerCase(),delta=b-a;if(/score|point|line|coin|level|progress|distance|kill/.test(name)){metricEvidence=true;reward+=clamp(delta*.12,-.6,1);if(delta>0){success=true;summary=`${k} ${a} → ${b}`}}else if(/lives?|life|health|hp/.test(name)){metricEvidence=true;if(delta<0){reward-=clamp(Math.abs(delta)*.12,0,.8);summary=`${k} ${a} → ${b}`}}}
   const rewardObserved=profile==='tetris'||metricEvidence||terminal;runtimeRewardProof ||= rewardObserved;if(runtimeRewardProof&&!rewardProofEmitted){rewardProofEmitted=true;telemetry('external-reward-proof',{decisionId:meta?.id,profile,metricEvidence,terminal,metricsBefore:pm,metricsAfter:nm})}
   if(profile!=='tetris'&&!runtimeRewardProof){reward=0;success=false;performance=0;summary='REWARD NOT PROVEN · Муха исследует управление, но веса НЕ обновляются до реального score/lives/progress/win';}
   if(profile==='tetris'&&prev?.visual&&next?.visual){const A=prev.visual,B=next.visual,deltaDensity=B.density-A.density,deltaHeight=B.height-A.height,lineLike=deltaDensity<-.025&&d>.035;
    reward=clamp((lineLike?.95:0)+(deltaHeight<-.035?.20:0)+(deltaHeight>.035?-.12:0)+(d>.025?.04:-.035),-1,1.2);success=reward>.08;performance=clamp(1-B.height*.72-B.density*.28,0,1);summary=lineLike?'похоже на очистку линии':deltaHeight<-.035?'поле стало ниже':deltaHeight>.035?'поле растёт вверх':'фигура/поле изменилось';
   }
   const out={reward:clamp(reward,-2,2),success,performance:clamp(performance,0,1),terminal,summary,details:{profile,visualDelta:+d.toFixed(4),prev:prev?.visual||null,next:next?.visual||null,metricsBefore:pm,metricsAfter:nm,autoConfidence:auto.confidence||0,rewardCandidate:!!auto.learningReady,rewardObserved:runtimeRewardProof,policyRisk:!!auto.policyRisk}};telemetry('external-outcome',{decisionId:meta?.id,...out});return out;
  },
  shouldLearn({result}={}){return !auto.policyRisk&&(profile==='tetris'||runtimeRewardProof===true||result?.details?.rewardObserved===true)},
  async reset(){try{location.reload()}catch{}},
  describeAction(i){return actions[i]?.label||String(i)},
  async unlockAudio(){try{await document.querySelector('audio,video')?.play?.()}catch{}return true}
 };
 telemetry('external-adapter-ready',{profile,mode,actions:actions.map(x=>x.id),title:document.title,autoConfidence:auto.confidence||0,rewardCandidate:!!auto.learningReady,runtimeProofRequired:profile!=='tetris',policyRisk:!!auto.policyRisk,rewardSignals:auto.metrics||[]});
})();
