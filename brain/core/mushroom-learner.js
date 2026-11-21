// Мозг мухи (грибовидное тело MaleCNS) в лабораториях платформы — тот же интерфейс, что у Learner (choose/learn/mode/view/export),
// поэтому Controller, сохранение, метрики и «ДОКАЖИ» (ZERO против LEARNED) работают без переделки.
// Режимы мозга мухи живут в том же состоянии под ключами «mb:<режим>»: статистика — в полях обычного режима,
// веса KC→MBON — в m.mb.w (base64). Нос общий для любой игры: до 10 признаков хода + до 7 признаков доски,
// каждый признак — 5 уровней = 85 каналов (на каждый канал — один PN каждой стороны).
// Вычисление и обучение — web/muha/mb-fly.mjs (один код с «Муха тебя обыграет» и прогонами в Node).
import {metrics} from './learner.js';
const ACT_F=10,OBS_F=7,LEVELS=5,CHANNELS=(ACT_F+OBS_F)*LEVELS,EPS=0.05,GAMMA=0.95,SAVE_EVERY=25;
const lvl=v=>{const x=Number(v);return Math.max(0,Math.min(LEVELS-1,Math.floor(Math.max(0,Math.min(1,Number.isFinite(x)?x:0))*LEVELS)))};
export const MB_INFO={engine:'mushroom-body-malecns/1',label:'Мозг мухи · грибовидное тело MaleCNS',channels:CHANNELS};
// сервер платформы раздаёт web/ по адресу /muha/, файлы мозга мухи — в web/muha/
export async function loadMushroom(base='/muha/muha/'){
  const lib=await import(`${base}mb-fly.mjs?v=2`);const r=await fetch(`${base}mb-data.json?v=1`);if(!r.ok)throw new Error(`mb-data ${r.status}`);
  const d=await r.json();return {lib,mb:lib.fromData(d.circuit)};
}
export class MushroomLearner{
  constructor(base,{lib,mb}){this.base=base;this.lib=lib;this.mb=mb;this.flies=new Map();this.engine=MB_INFO.engine}
  get state(){return this.base.state}
  key(name){return `mb:${name}`}
  fly(name){const k=this.key(name);let f=this.flies.get(k);if(f)return f;const m=this.base.mode(k,2);
    f=new this.lib.MBFly(this.mb,{channels:CHANNELS,seed:7,lr:0.05,gamma:GAMMA});if(m.mb?.w){try{const w=this.lib.wFromB64(m.mb.w);if(w.length===f.w.length)f.w=w}catch{}}
    m.mb=m.mb||{engine:MB_INFO.engine,channels:CHANNELS,updates:0};this.flies.set(k,f);return f}
  channels(features,action){const a=Array.isArray(action?.features)?action.features:[],o=Array.isArray(features)?features:[],out=[];
    for(let i=0;i<ACT_F;i++)out.push(i*LEVELS+lvl(a[i]));for(let i=0;i<OBS_F;i++)out.push((ACT_F+i)*LEVELS+lvl(o[i]));return out}
  scoreAll(name,features,actions){const f=this.fly(name);return actions.map(a=>{const code=f.code(this.channels(features,a));return {code,q:f.value(code)}})}
  mode(name,n){return this.base.mode(this.key(name),n)}
  view(name){return this.base.view(this.key(name))}
  snapshot(name){return this.view(name)}
  choose(name,features,context,actions,cfg={}){
    const aa=actions.map((a,i)=>typeof a==='object'&&a?{...a,_index:i}:{id:String(a),label:String(a),_index:i}),m=this.mode(name,aa.length),variant=String(cfg.policyVariant||'train'),frozen=variant!=='train';
    const sc=this.scoreAll(name,features,aa);let best=0;sc.forEach((s,i)=>{if(s.q>sc[best].q)best=i});
    let pick=best,explored=false;const R=Math.random;
    if(variant==='zero'||variant==='baseline'){pick=Math.floor(R()*aa.length);explored=true}else if(variant==='train'&&R()<EPS){pick=Math.floor(R()*aa.length);explored=true}
    const qs=sc.map(s=>s.q).sort((a,b)=>b-a),margin=(qs[0]||0)-(qs[1]||0);
    if(!frozen){m.decisions=(m.decisions||0)+1;m.epsilon=EPS;m.actionCounts[pick]=(m.actionCounts[pick]||0)+1;const c=String(context||'global').slice(0,120);m.contexts[c]=(m.contexts[c]||0)+1;m.updatedAt=new Date().toISOString();m.revision++}
    const reason=variant==='zero'||variant==='baseline'?'ZERO RANDOM · случайный законный ход':variant==='learned'?'LEARNED FROZEN · мозг мухи, синапсы заморожены':explored?'TRAIN · поиск':'TRAIN · мозг мухи: лучший «запах»';
    m.last={context:String(context||''),action:pick,actionId:aa[pick]?.id||String(pick),explored,reason,epsilon:EPS,q:+sc[pick].q.toFixed(6),margin:+margin.toFixed(6),at:Date.now()};
    return {action:pick,selectedAction:aa[pick],actionVector:[],stateVector:[],explored,epsilon:variant==='train'?EPS:0,q:+sc[pick].q.toFixed(6),scores:sc.map(s=>+s.q.toFixed(5)),margin:+margin.toFixed(6),reason,policyVariant:variant,frozenEvaluation:frozen,candidateCount:aa.length,_mbCode:sc[pick].code};
  }
  learn(name,features,context,choice,reward,nextFeatures,nextContext,nextActions,{success=null,terminal=false,summary='',performance=null}={}){
    const f=this.fly(name),m=this.mode(name,Math.max(1,Number(choice?.candidateCount)||1)),code=choice?._mbCode||f.code(this.channels(features,choice?.selectedAction));
    const r=Math.max(-2,Math.min(2,Number(reward)||0)),qBefore=f.value(code);
    let next=0;if(!terminal&&Array.isArray(nextActions)&&nextActions.length){const ns=this.scoreAll(name,nextFeatures,nextActions);next=Math.max(...ns.map(s=>s.q))}
    const target=r+(terminal?0:GAMMA*next),delta=target-qBefore;f.learn(code,delta);const qAfter=f.value(code);
    m.outcomes=(m.outcomes||0)+1;m.trainingSteps=(m.trainingSteps||0)+1;m.totalReward=(m.totalReward||0)+r;m.rewardEma=(1-.09)*(Number(m.rewardEma)||0)+.09*r;
    const ok=typeof success==='boolean'?success:r>0;if(ok)m.successes=(m.successes||0)+1;else m.failures=(m.failures||0)+1;
    const perf=performance!==null&&performance!==undefined&&Number.isFinite(Number(performance))?Math.max(0,Math.min(1,Number(performance))):null;
    if(perf!=null){m.performanceEma=m.performanceEma==null?perf:.93*m.performanceEma+.07*perf;m.performanceSamples=(m.performanceSamples||0)+1}
    m.history.push({t:Date.now(),context:String(context||'').slice(0,120),action:Number(choice?.action)||0,actionId:choice?.selectedAction?.id||'',reward:+r.toFixed(3),ok,performance:perf==null?null:+perf.toFixed(3),summary:String(summary).slice(0,180),q0:+qBefore.toFixed(4),q1:+qAfter.toFixed(4),terminal:!!terminal,loss:+(.5*delta*delta).toFixed(6),replayMultiplier:1,gradientUpdates:1});
    if(m.history.length>240)m.history.splice(0,m.history.length-240);
    m.mb.updates=(m.mb.updates||0)+1;if(terminal||m.mb.updates%SAVE_EVERY===0)m.mb.w=this.lib.wToB64(f.w);
    m.updatedAt=new Date().toISOString();m.revision++;const mm=metrics(m);
    return {qBefore,qAfter,target,alpha:f.lr,visits:m.outcomes,loss:.5*delta*delta,replayMultiplier:1,gradientUpdates:1,mode:this.view(name),metrics:mm};
  }
  saveWeights(){for(const [k,f] of this.flies){const m=this.base.state.modes[k];if(m&&m.mb)m.mb.w=this.lib.wToB64(f.w)}}
  reset(name){if(name){this.base.reset(this.key(name));this.flies.delete(this.key(name))}else{this.base.reset();this.flies.clear()}}
  resetAll(){this.flies.clear();return this.base.resetAll()}
  export(){this.saveWeights();return this.base.export()}
  recordMetaDecision(d){return this.base.recordMetaDecision(d)}
  metaSnapshot(){return this.base.metaSnapshot()}
}
