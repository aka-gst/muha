const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const now=()=>new Date().toISOString();

export function ensureMeta(state){
  if(!state.meta||typeof state.meta!=='object')state.meta={};
  const m=state.meta;
  m.version=1;
  if(!m.skills||typeof m.skills!=='object')m.skills={};
  if(!m.mastery||typeof m.mastery!=='object')m.mastery={};
  if(!Array.isArray(m.decisions))m.decisions=[];
  if(!m.updatedAt)m.updatedAt=now();
  return m;
}

function skill(state,id,label){
  const meta=ensureMeta(state);
  if(!meta.skills[id])meta.skills[id]={id,label,attempts:0,successes:0,rewardEma:0,confidence:0,modes:{},updatedAt:null,lastSummary:''};
  return meta.skills[id];
}

function touchSkill(state,id,label,mode,{success,reward=0,summary=''}={}){
  const s=skill(state,id,label);
  s.attempts++;
  if(success)s.successes++;
  const a=s.attempts<10?.22:.08;
  s.rewardEma=(1-a)*(Number(s.rewardEma)||0)+a*(Number(reward)||0);
  const rate=s.attempts?s.successes/s.attempts:0;
  const evidence=1-Math.exp(-s.attempts/18);
  s.confidence=+clamp(rate*evidence,0,1).toFixed(4);
  const mm=s.modes[mode]||(s.modes[mode]={attempts:0,successes:0,rewardEma:0});
  mm.attempts++;if(success)mm.successes++;
  mm.rewardEma=+(0.88*(Number(mm.rewardEma)||0)+0.12*(Number(reward)||0)).toFixed(4);
  s.lastSummary=String(summary||'').slice(0,180);
  s.updatedAt=now();
  ensureMeta(state).updatedAt=s.updatedAt;
  return s;
}

export function observeSkills(state,mode,context,result,metrics={}){
  const text=`${context||''} ${result?.summary||''} ${JSON.stringify(result?.debug||result?.details||{})}`.toLowerCase();
  const success=typeof result?.success==='boolean'?result.success:(Number(result?.reward)||0)>0;
  const reward=Number(result?.reward)||0;

  if(['room','doom','classicube','surf','odor','follow'].includes(mode))
    touchSkill(state,'navigation','Навигация',mode,{success,reward,summary:result?.summary});

  if(/stuck|застр|no.?progress|recovery|obstacle|препятств|wall|стен/.test(text))
    touchSkill(state,'escape_stuck','Выход из застревания',mode,{success,reward,summary:result?.summary});

  if(mode==='rhythm')
    touchSkill(state,'timing','Точное действие по времени',mode,{success,reward,summary:result?.summary});

  if(mode==='trade')
    touchSkill(state,'prediction','Прогноз результата',mode,{success,reward,summary:result?.summary});

  if(mode==='rubik')
    touchSkill(state,'sequence_planning','Последовательность действий',mode,{success,reward,summary:result?.summary});

  if(['hexapod','odor','follow'].includes(mode))
    touchSkill(state,'goal_motion','Целенаправленное движение',mode,{success,reward,summary:result?.summary});

  const mastery=masterySnapshot(metrics, state?.modes?.[mode]);
  ensureMeta(state).mastery[mode]={...mastery,updatedAt:now()};
  return ensureMeta(state);
}

export function masterySnapshot(metrics={},modeState={}){
  const outcomes=Number(modeState?.outcomes)||0;
  const success=Number(metrics?.success);
  const performance=Number(metrics?.performance);
  const confidence=Number(metrics?.confidence);
  const trend=Number(metrics?.rewardTrend)||0;
  const enough=outcomes>=40;
  const mastered=!!(enough&&success>=88&&performance>=82&&trend>=-0.04);
  let level='learning';
  if(outcomes<12)level='insufficient-data';
  else if(mastered)level='mastered';
  else if(success>=70&&performance>=65)level='competent';
  else if(trend<-.08)level='regressing';
  return {level,mastered,outcomes,success:Number.isFinite(success)?success:null,performance:Number.isFinite(performance)?performance:null,confidence:Number.isFinite(confidence)?confidence:null,rewardTrend:trend};
}

const SKILL_TARGETS={
  navigation:new Set(['room','surf','doom','classicube','hexapod','odor','follow']),
  escape_stuck:new Set(['room','surf','doom','classicube','hexapod','odor','follow']),
  goal_motion:new Set(['room','surf','doom','classicube','hexapod','odor','follow']),
  timing:new Set(['rhythm']),
  prediction:new Set(['trade']),
  sequence_planning:new Set(['rubik','brain'])
};
export function skillAppliesToMode(skillId,mode){return !!SKILL_TARGETS[skillId]?.has(mode)}

export function transferCandidates(state,currentMode){
  const meta=ensureMeta(state);
  return Object.values(meta.skills)
    .filter(s=>s.confidence>=.45&&skillAppliesToMode(s.id,currentMode)&&Object.keys(s.modes||{}).some(m=>m!==currentMode))
    .sort((a,b)=>b.confidence-a.confidence)
    .slice(0,6)
    .map(s=>({id:s.id,label:s.label,confidence:s.confidence,learnedIn:Object.keys(s.modes||{}).filter(m=>m!==currentMode)}));
}

// Cross-game knowledge is only a small prior. It can help unseen/ambiguous states,
// but it never overrides a Q-policy that has already separated through real outcomes.
export function transferActionBias(state,mode,context,actions=[]){
  const meta=ensureMeta(state),latest=[...(meta.decisions||[])].reverse().find(d=>d?.mode===mode&&d?.transferSkill&&d.transferSkill!=='none');
  const id=latest?.transferSkill,skill=id&&meta.skills?.[id];
  if(!id||!skill||!skillAppliesToMode(id,mode)||Number(skill.confidence)<.55)return {skill:'none',confidence:0,bias:Array(actions.length).fill(0)};
  const ctx=String(context||'').toLowerCase(),txt=a=>`${a?.id||''} ${a?.label||''}`.toLowerCase();
  const bias=actions.map(a=>{
    const t=txt(a),forward=/forward|straight|впер[её]д|прямо|держит/.test(t),turn=/left|right|turn|рул|поворач|влево|вправо/.test(t),reverse=/reverse|назад/.test(t),jump=/jump|прыж/.test(t);
    if(id==='escape_stuck'){
      const stuck=/stuck|застр|преград|obstacle|wall|стен|no.?progress/.test(ctx);if(!stuck)return 0;
      if(reverse)return 1;if(turn)return .85;if(jump)return .35;if(forward)return -.45;return 0;
    }
    if(id==='navigation'||id==='goal_motion'){
      if(forward)return 1;if(turn)return .35;if(jump)return .12;return 0;
    }
    if(id==='timing')return /lane|дорож|hit|нажим/.test(t)?1:0;
    if(id==='prediction')return /buy|sell|рост|паден|покуп|прода/.test(t)?.7:0;
    return 0;
  });
  return {skill:id,confidence:Number(skill.confidence)||0,bias};
}

export function recordMetaDecision(state,decision){
  const meta=ensureMeta(state);
  meta.decisions.push({...decision,at:decision.at||now()});
  if(meta.decisions.length>120)meta.decisions.splice(0,meta.decisions.length-120);
  meta.updatedAt=now();
}

export function mergeMeta(a,b){
  const A=ensureMeta({meta:a?JSON.parse(JSON.stringify(a)):undefined});
  const B=ensureMeta({meta:b?JSON.parse(JSON.stringify(b)):undefined});
  const out={version:1,skills:{},mastery:{},decisions:[],updatedAt:now()};
  for(const id of new Set([...Object.keys(A.skills||{}),...Object.keys(B.skills||{})])){
    const x=A.skills[id],y=B.skills[id];
    if(!x)out.skills[id]=y;
    else if(!y)out.skills[id]=x;
    else out.skills[id]=(Date.parse(y.updatedAt||0)||0)>(Date.parse(x.updatedAt||0)||0)?y:x;
  }
  out.mastery={...(A.mastery||{}),...(B.mastery||{})};
  const seen=new Set();
  for(const d of [...(A.decisions||[]),...(B.decisions||[])].sort((x,y)=>(Date.parse(x.at||0)||0)-(Date.parse(y.at||0)||0))){
    const k=`${d.at||''}:${d.mode||''}:${d.nextStep||''}`;
    if(!seen.has(k)){seen.add(k);out.decisions.push(d)}
  }
  if(out.decisions.length>120)out.decisions=out.decisions.slice(-120);
  return out;
}
