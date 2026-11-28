const REQUIRED_METHODS=['observe','act','evaluate'];

const POLICY_RISK_KEYS=[
  'bestAction','bestMove','recommendedAction','recommendedMove','recommendMove',
  'solver','autopilot','aiMove','botMove','perfectMove','policyHint'
];

function fn(v){return typeof v==='function'}
function arr(v){return Array.isArray(v)}

export function validateGameAdapter(game,mode='game'){
  const errors=[],warnings=[],riskKeys=[];
  if(!game||typeof game!=='object')errors.push('FlyBoxGame missing');
  for(const name of REQUIRED_METHODS)if(!fn(game?.[name]))errors.push(`required method missing: ${name}()`);
  if(!fn(game?.reset))warnings.push('reset() missing: episode reset may require page reload');
  if(!fn(game?.start))warnings.push('start() missing: controller will attach without explicit start handshake');

  const actions=arr(game?.actions)?game.actions:[];
  if(!actions.length&&!fn(game?.getActions))errors.push('no actions[] and no getActions()');
  const sample=actions.slice(0,64);
  const ids=new Set();
  for(const [i,a] of sample.entries()){
    if(!a||typeof a!=='object'){warnings.push(`action ${i} is not an object`);continue}
    const id=String(a.id??i);
    if(ids.has(id))warnings.push(`duplicate action id: ${id}`);ids.add(id);
    for(const key of POLICY_RISK_KEYS)if(key in a)riskKeys.push(`action.${key}`);
  }
  for(const key of POLICY_RISK_KEYS)if(key in (game||{}))riskKeys.push(key);

  const manifest=game?.manifest||globalThis.FlyBoxManifest||null;
  if(manifest){
    if(manifest.recommender===true||manifest.hiddenPolicy===true)riskKeys.push('manifest.hiddenPolicy/recommender');
    if(manifest.rewardSource==='heuristic-only')warnings.push('manifest says reward is heuristic-only; runtime proof required before learning');
  }
  if(game?.hiddenPolicyRisk===true)riskKeys.push('hiddenPolicyRisk');
  if(riskKeys.length)errors.push(`policy contamination risk: ${[...new Set(riskKeys)].join(', ')}`);

  const learningRevision=Number(game?.learningRevision)||0;
  if(!learningRevision)warnings.push('learningRevision missing; adapter changes cannot safely invalidate old weights');

  return {
    schema:'flybox.adapter-validation/1',
    mode,
    ok:errors.length===0,
    learningSafe:errors.length===0 && game?.learningEnabled!==false,
    errors,warnings,
    capabilities:{
      dynamicActions:fn(game?.getActions),
      explicitReset:fn(game?.reset),
      explicitStart:fn(game?.start),
      canGateLearning:fn(game?.shouldLearn),
      actionCount:actions.length,
      learningRevision:learningRevision||null
    },
    manifest:manifest&&typeof manifest==='object'?manifest:null
  };
}
