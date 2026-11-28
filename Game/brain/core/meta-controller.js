import {masterySnapshot,transferCandidates} from './skills.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

function localDecision(payload){
  const m=payload.metrics||{},s=payload.learner||{},mastery=masterySnapshot(m,s),ratio=s.decisions?Number(s.outcomes||0)/Math.max(1,Number(s.decisions)):1;
  let nextStep='continue_learning',reason='local fallback: continue';
  if(Number(s.outcomes)>=16&&Number(s.successes)===0&&Number(m.performance||0)===0){
    nextStep='repair_adapter';reason='исходы есть, но физическое действие ни разу не подтверждено — это похоже на runtime/input bridge, а не на проблему обучения'
  }
  else if(ratio<.45&&Number(s.decisions)>=12){nextStep='debug_runtime';reason='слишком мало исходов относительно решений'}
  else if(mastery.mastered){nextStep='increase_curriculum';reason='режим стабильно освоен'}
  else if(Number(m.rewardTrend)<-.08&&Number(s.outcomes)>=20){nextStep='change_strategy';reason='устойчивый отрицательный тренд'}
  else if(Number(m.revisit)<25&&Number(s.outcomes)>=30){nextStep='simplify_state';reason='контексты почти не повторяются'}
  const transfer=(payload.transferCandidates||[])[0]?.id||'none';
  return {
    provider:'local-fallback',
    model:null,
    masteredProbability:mastery.mastered?.97:mastery.level==='competent'?.58:.12,
    needsStrategyChangeProbability:nextStep==='change_strategy'?.9:nextStep==='repair_adapter'?.98:nextStep==='debug_runtime'?.72:.22,
    nextStep,
    transferSkill:transfer,
    reason
  };
}

export class MetaController{
  constructor({onDecision,onStatus}={}){
    this.onDecision=onDecision||(()=>{});
    this.onStatus=onStatus||(()=>{});
    this.lastOutcomeByMode={};
    this.inFlight=new Map();
  }
  shouldEvaluate(mode,state,metrics,force=false){
    if(force)return true;
    const out=Number(state?.outcomes)||0,prev=Number(this.lastOutcomeByMode[mode])||0;
    if(out<12)return false;
    if(out-prev>=20)return true;
    if(Number(metrics?.rewardTrend)<-.08&&out-prev>=6)return true;
    if(Number(metrics?.skill)>=80&&out-prev>=8)return true;
    if(Number(state?.decisions)>=12&&out/Math.max(1,Number(state.decisions))<.45&&out-prev>=4)return true;
    return false;
  }
  async maybeEvaluate({mode,episode,state,metrics,learnerState,lastOutcome,force=false}){
    if(!mode||this.inFlight.get(mode))return null;
    if(!this.shouldEvaluate(mode,state,metrics,force))return null;
    this.lastOutcomeByMode[mode]=Number(state?.outcomes)||0;
    const payload={
      mode,episode,
      metrics,
      learner:{
        decisions:Number(state?.decisions)||0,outcomes:Number(state?.outcomes)||0,
        successes:Number(state?.successes)||0,failures:Number(state?.failures)||0,
        rewardEma:Number(state?.rewardEma)||0,epsilon:Number(state?.epsilon)||0,
        contexts:Object.keys(state?.q||{}).length,last:state?.last||null
      },
      lastOutcome:lastOutcome||null,
      transferCandidates:transferCandidates(learnerState,mode)
    };
    const run=(async()=>{
      this.onStatus({state:'thinking',mode});
      try{
        const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),7000);
        let data;
        try{
          const r=await fetch('/api/meta/decide',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload),signal:ctrl.signal});
          if(!r.ok)throw new Error(`HTTP ${r.status}`);
          data=await r.json();
        }finally{clearTimeout(timer)}
        const decision={...data,mode,episode,outcomes:Number(state?.outcomes)||0,at:new Date().toISOString()};
        this.onDecision(decision);this.onStatus({state:'ready',mode,decision});
        return decision;
      }catch(e){
        const decision={...localDecision(payload),mode,episode,outcomes:Number(state?.outcomes)||0,at:new Date().toISOString(),error:String(e?.message||e)};
        this.onDecision(decision);this.onStatus({state:'fallback',mode,decision});
        return decision;
      }finally{this.inFlight.delete(mode)}
    })();
    this.inFlight.set(mode,run);return run;
  }
}
