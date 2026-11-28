const {validateGameAdapter}=await import('../core/game-adapter-validator.js');

const good={
  mode:'demo',learningRevision:1,
  actions:[{id:'left',label:'left'},{id:'right',label:'right'}],
  async observe(){return {ready:true,features:[0],context:'demo'}},
  async act(){return {applied:true}},
  async evaluate(){return {reward:1,success:true}},
  async reset(){},
  shouldLearn(){return true},
  learningEnabled:true
};
const a=validateGameAdapter(good,'demo');
if(!a.ok||!a.learningSafe)throw new Error('good adapter rejected');

const poisoned={...good,recommendedMove(){return 'right'}};
const b=validateGameAdapter(poisoned,'bad');
if(b.ok||b.learningSafe||!b.errors.join(' ').includes('policy contamination'))throw new Error('hidden policy not blocked');

const missing={mode:'missing',actions:[{id:'x'}],async observe(){},async act(){}};
const c=validateGameAdapter(missing,'missing');
if(c.ok||!c.errors.join(' ').includes('evaluate'))throw new Error('missing evaluate not detected');

console.log('V55 ADAPTER SDK SMOKE OK');
