globalThis.localStorage={
  _m:new Map(),
  getItem(k){return this._m.has(k)?this._m.get(k):null},
  setItem(k,v){this._m.set(k,String(v))},
  removeItem(k){this._m.delete(k)}
};
const {CompanionLearner}=await import('../core/companion-learner.js');
const ai=new CompanionLearner({storageKey:'smoke-ai'});
let before=ai.snapshot('demo');
if(before.continued||before.oldSamples!==0||before.newSamples!==0)throw new Error('fresh model origin incorrect');

const sample={mode:'demo',features:[.8,.1,-.2],context:'враг справа | близко',actionId:'turn_right'};
const p0=ai.predict(sample);
for(let i=0;i<30;i++){
  ai.learn({...sample,reward:.8,success:true,summary:'успешный манёвр'});
}
const after=ai.snapshot('demo');
const p1=ai.predict(sample);
if(after.totalSamples!==30||after.newSamples!==30)throw new Error('session sample counters incorrect');
if(!(p1.reward>p0.reward))throw new Error(`reward predictor did not learn: ${p0.reward} -> ${p1.reward}`);
if(!(p1.success>p0.success))throw new Error(`success predictor did not learn: ${p0.success} -> ${p1.success}`);

const aiReloaded=new CompanionLearner({storageKey:'smoke-ai'});
const reload=aiReloaded.snapshot('demo');
if(!reload.continued||reload.oldSamples!==30||reload.newSamples!==0)throw new Error('continued-session origin incorrect');

console.log(JSON.stringify({
 fresh:before,
 learned:{rewardBefore:p0.reward,rewardAfter:p1.reward,successBefore:p0.success,successAfter:p1.success,samples:after.totalSamples},
 reloaded:{continued:reload.continued,oldSamples:reload.oldSamples,newSamples:reload.newSamples}
},null,2));
