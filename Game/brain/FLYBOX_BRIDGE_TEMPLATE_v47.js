// Copy this into a browser game and adapt only environment-specific state/action/reward.
window.FlyBoxBridge = {
  learningRevision: 47,
  actions: [
    {id:'left', label:'left'},
    {id:'right', label:'right'},
  ],
  async start(){ return {ok:true}; },
  async observe(){ return {ready:true, features:[0], context:'state', summary:'state', terminal:false}; },
  async act(actionIndex){ return {applied:true, actionIndex}; },
  async evaluate(prev, actionIndex, next, result){ return {reward:0, success:false, performance:0, terminal:!!next?.terminal, summary:'replace with real game result'}; },
  async reset(){ location.reload(); }
};
