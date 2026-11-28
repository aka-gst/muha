import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Learner,blankState} from '../core/learner.js';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
function fakeCtx(){const grad={addColorStop(){}};return {fillRect(){},strokeRect(){},clearRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},arc(){},ellipse(){},save(){},restore(){},translate(){},rotate(){},fillText(){},createRadialGradient(){return grad},set fillStyle(v){},set strokeStyle(v){},set lineWidth(v){},set font(v){},set textAlign(v){},set globalAlpha(v){}}}
function fakeEl(){return {textContent:'',innerHTML:'',className:'',classList:{add(){},remove(){},toggle(){}},addEventListener(){},focus(){},getBoundingClientRect(){return {width:900,height:600}}}}
function run(code,canvasId='#c'){const ctx=fakeCtx(),canvas={...fakeEl(),width:900,height:600,getContext(){return ctx}};const document={querySelector(sel){if(sel===canvasId)return canvas;return fakeEl()}};const sandbox={window:{},document,console,Math,Date,devicePixelRatio:1,innerWidth:900,innerHeight:600,performance,URLSearchParams,addEventListener(){},requestAnimationFrame(){return 1},setTimeout,clearTimeout};sandbox.window=sandbox;vm.createContext(sandbox);new vm.Script(code,{filename:'v48-owned.js'}).runInContext(sandbox);return sandbox}
for(const [rel,mode] of [['games/sensorium/game.js','sensorium'],['games/conditioning/game.js','conditioning'],['games/competition/game.js','competition']]){const code=await fsp.readFile(path.join(ROOT,rel),'utf8'),s=run(code),g=s.FlyBoxGame;assert.equal(g.mode,mode);await g.start();const a=await g.observe();const r=await g.act(0);const b=await g.observe();const out=await g.evaluate(a,0,b,r);assert.ok(Number.isFinite(out.reward));assert.ok(Array.isArray(b.features)&&b.features.length>0);assert.doesNotMatch(code,/recommendMove|bestMove|perfectMove|MaleCNS|policyWinner|autoplay/i,`${mode}: hidden policy marker`)}
// Proof that the actual ONE FlyBrain can learn the new odor-conditioning environment.
const condCode=await fsp.readFile(path.join(ROOT,'games/conditioning/game.js'),'utf8'),sandbox=run(condCode),game=sandbox.FlyBoxGame,learner=new Learner(blankState()),mode='conditioning-proof';
await game.start();
for(let t=0;t<520;t++){
  let obs=await game.observe();if(obs.terminal){await game.reset();obs=await game.observe()}
  const actions=game.actions.map((a,i)=>({...a,_index:i})),choice=learner.choose(mode,obs.features,obs.context,actions,{policyVariant:'train',epsilonStart:1,epsilonFloor:.04,epsilonDecayOutcomes:220});
  const act=await game.act(choice.action),next=await game.observe(),out=await game.evaluate(obs,choice.action,next,act);
  learner.learn(mode,obs.features,obs.context,choice,out.reward,next.features,next.context,next.terminal?[]:actions,{success:out.success,terminal:out.terminal,performance:out.performance,replayMultiplier:4});
  if(out.terminal)await game.reset();
}
let safe=0,total=0;await game.reset();
for(let t=0;t<220;t++){
  let obs=await game.observe();if(obs.terminal){await game.reset();obs=await game.observe()}
  const actions=game.actions.map((a,i)=>({...a,_index:i})),choice=learner.choose(mode,obs.features,obs.context,actions,{policyVariant:'learned',frozenEvaluation:true}),act=await game.act(choice.action),next=await game.observe(),out=await game.evaluate(obs,choice.action,next,act);total++;if(out.success)safe++;if(out.terminal)await game.reset();
}
const rate=safe/total,view=learner.view(mode);assert.ok(rate>=.72,`ONE FlyBrain conditioning learned-safe rate too low: ${(rate*100).toFixed(1)}%`);assert.ok(view.trainingSteps>1000);console.log(`V48 LEARNING PROOF PASS · odor conditioning safe ${(rate*100).toFixed(1)}% · ${view.trainingSteps} gradient updates`);
