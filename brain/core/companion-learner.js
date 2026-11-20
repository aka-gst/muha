const VERSION=1;
const DEFAULT_KEY='flybox-companion-ai-v1';
const DIM=64;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const sigmoid=x=>1/(1+Math.exp(-clamp(x,-18,18)));
const tanh=Math.tanh;
const now=()=>new Date().toISOString();

function hash32(input=''){
  let h=2166136261>>>0;
  for(let i=0;i<input.length;i++){h^=input.charCodeAt(i);h=Math.imul(h,16777619)}
  return h>>>0;
}
function blankMode(){
  return {
    samples:0,
    rewardW:Array(DIM).fill(0),
    successW:Array(DIM).fill(0),
    rewardBias:0,
    successBias:0,
    rewardMaeEma:null,
    successAccEma:null,
    rewardMeanEma:0,
    lastPrediction:null,
    lastOutcome:null,
    contexts:{},
    updatedAt:null
  };
}
function blankState(){
  return {version:VERSION,kind:'online-predictive-world-model',createdAt:now(),updatedAt:null,modes:{}};
}
function valid(x){return x&&x.version===VERSION&&x.kind==='online-predictive-world-model'&&x.modes&&typeof x.modes==='object'}
function safeNum(v){const n=Number(v);return Number.isFinite(n)?clamp(n,-4,4):0}
function vector(features=[],context='',actionId=''){
  const x=Array(DIM).fill(0);
  const numeric=Array.isArray(features)?features.slice(0,32):[];
  for(let i=0;i<numeric.length;i++){
    const idx=(i*7+3)%DIM;
    x[idx]+=safeNum(numeric[i]);
  }
  const words=String(context||'').toLowerCase().split(/[^\p{L}\p{N}_-]+/u).filter(Boolean).slice(0,24);
  for(const word of words){
    const h=hash32('ctx:'+word),idx=h%DIM,sign=(h&1)?1:-1;
    x[idx]+=0.35*sign;
  }
  const ah=hash32('action:'+String(actionId)),aidx=ah%DIM;
  x[aidx]+=1;
  let norm=Math.sqrt(x.reduce((s,v)=>s+v*v,0))||1;
  if(norm>4){const k=4/norm;for(let i=0;i<x.length;i++)x[i]*=k}
  return x;
}
function dot(w,x){let s=0;for(let i=0;i<DIM;i++)s+=(Number(w[i])||0)*x[i];return s}
function modeClone(m){return JSON.parse(JSON.stringify(m))}

export class CompanionLearner{
  constructor({storageKey=DEFAULT_KEY}={}){
    this.storageKey=storageKey;
    this.state=this._load();
    this.sessionBaseline={};
    for(const [mode,m] of Object.entries(this.state.modes||{})){
      this.sessionBaseline[mode]={samples:Number(m.samples)||0};
    }
  }
  _load(){
    try{
      const x=JSON.parse(localStorage.getItem(this.storageKey)||'null');
      if(valid(x))return x;
    }catch{}
    return blankState();
  }
  _save(){
    this.state.updatedAt=now();
    try{localStorage.setItem(this.storageKey,JSON.stringify(this.state))}catch{}
  }
  mode(name){
    if(!this.state.modes[name])this.state.modes[name]=blankMode();
    if(!this.sessionBaseline[name])this.sessionBaseline[name]={samples:0};
    return this.state.modes[name];
  }
  predict({mode,features,context,actionId}={}){
    const m=this.mode(mode),x=vector(features,context,actionId);
    const reward=tanh(dot(m.rewardW,x)+m.rewardBias);
    const success=sigmoid(dot(m.successW,x)+m.successBias);
    const prediction={
      at:now(),reward:+reward.toFixed(4),success:+success.toFixed(4),
      actionId:String(actionId??''),context:String(context||''),sampleCount:Number(m.samples)||0
    };
    m.lastPrediction=prediction;
    return {...prediction,_x:x};
  }
  learn({mode,features,context,actionId,reward,success,summary=''}={}){
    const m=this.mode(mode);
    const pred=this.predict({mode,features,context,actionId});
    const x=pred._x;
    const yReward=clamp(Number(reward)||0,-1,1);
    const ySuccess=typeof success==='boolean'?(success?1:0):(yReward>0?1:0);
    const rewardErr=pred.reward-yReward;
    const successErr=pred.success-ySuccess;
    const lr=Math.max(.008,.045/Math.sqrt(1+(Number(m.samples)||0)/80));

    // Online SGD: reward regression + success logistic head.
    for(let i=0;i<DIM;i++){
      m.rewardW[i]-=lr*rewardErr*(1-pred.reward*pred.reward)*x[i];
      m.successW[i]-=lr*successErr*x[i];
    }
    m.rewardBias-=lr*rewardErr*(1-pred.reward*pred.reward);
    m.successBias-=lr*successErr;

    m.samples=(Number(m.samples)||0)+1;
    const mae=Math.abs(rewardErr);
    const correct=(pred.success>=.5?1:0)===ySuccess?1:0;
    m.rewardMaeEma=m.rewardMaeEma==null?mae:.94*m.rewardMaeEma+.06*mae;
    m.successAccEma=m.successAccEma==null?correct:.94*m.successAccEma+.06*correct;
    m.rewardMeanEma=.97*(Number(m.rewardMeanEma)||0)+.03*yReward;
    m.updatedAt=now();

    const ckey=String(context||'global').slice(0,100);
    const c=m.contexts[ckey]||{n:0,reward:0,successes:0};
    c.n++;c.reward+=yReward;if(ySuccess)c.successes++;m.contexts[ckey]=c;

    const after=this.predict({mode,features,context,actionId});
    m.lastOutcome={
      at:now(),reward:yReward,success:ySuccess,summary:String(summary||''),
      beforeReward:pred.reward,afterReward:after.reward,
      beforeSuccess:pred.success,afterSuccess:after.success,
      absoluteRewardError:+mae.toFixed(4)
    };
    this._save();
    return this.snapshot(mode);
  }
  snapshot(mode){
    const m=this.mode(mode);
    const base=this.sessionBaseline[mode]||{samples:0};
    const total=Number(m.samples)||0;
    const old=Number(base.samples)||0;
    return {
      kind:'online-predictive-world-model',
      mode,
      continued:old>0,
      oldSamples:old,
      newSamples:Math.max(0,total-old),
      totalSamples:total,
      rewardMae:m.rewardMaeEma==null?null:+m.rewardMaeEma.toFixed(4),
      successAccuracy:m.successAccEma==null?null:Math.round(m.successAccEma*100),
      knownContexts:Object.keys(m.contexts||{}).length,
      lastPrediction:m.lastPrediction?{...m.lastPrediction}:null,
      lastOutcome:m.lastOutcome?{...m.lastOutcome}:null,
      createdAt:this.state.createdAt,
      updatedAt:m.updatedAt
    };
  }
  reset(mode){
    if(mode){
      this.state.modes[mode]=blankMode();
      this.sessionBaseline[mode]={samples:0};
    }else{
      this.state=blankState();
      this.sessionBaseline={};
    }
    this._save();
  }
}
