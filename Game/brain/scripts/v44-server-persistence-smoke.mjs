import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {Learner,blankState} from '../core/learner.js';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const tmp=await fsp.mkdtemp(path.join(os.tmpdir(),'flybrain-v44-server-'));
const data=path.join(tmp,'data'),logs=path.join(tmp,'logs');
await fsp.mkdir(data,{recursive:true});await fsp.mkdir(logs,{recursive:true});

const actions=[{id:'bad',features:[0]},{id:'good',features:[1]}],features=[.2,.4,.1],context='restart-fixture';
const learner=new Learner(blankState());
const rnd=Math.random;
for(let i=0;i<90;i++){
  Math.random=()=>.01;let c=learner.choose('fixture',features,context,actions,{policyVariant:'zero',frozenEvaluation:true});learner.learn('fixture',features,context,c,-1,features,context,actions,{success:false,performance:0});
  Math.random=()=>.99;c=learner.choose('fixture',features,context,actions,{policyVariant:'zero',frozenEvaluation:true});learner.learn('fixture',features,context,c,1,features,context,actions,{success:true,performance:1});
}
Math.random=rnd;
const trained=learner.export();
assert.equal(learner.choose('fixture',features,context,actions,{policyVariant:'learned',frozenEvaluation:true}).selectedAction.id,'good');

async function start(){
  const child=spawn(process.execPath,[path.join(ROOT,'scripts/server.mjs')],{cwd:ROOT,env:{...process.env,FLYBOX_DATA_DIR:data,FLYBOX_LOG_DIR:logs,JLB_HOME:tmp},stdio:['ignore','pipe','pipe']});
  let out='',err='';child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');child.stdout.on('data',d=>out+=d);child.stderr.on('data',d=>err+=d);
  const port=await new Promise((resolve,reject)=>{const deadline=setTimeout(()=>reject(new Error(`server timeout\n${out}\n${err}`)),15000);const check=()=>{const m=out.match(/FLYBOX_PORT=(\d+)/);if(m){clearTimeout(deadline);resolve(Number(m[1]));}};child.stdout.on('data',check);child.once('exit',code=>{clearTimeout(deadline);reject(new Error(`server exited ${code}\n${out}\n${err}`))});check();});
  return {child,base:`http://127.0.0.1:${port}`,out:()=>out,err:()=>err};
}
async function stop(s){if(s.child.exitCode==null){s.child.kill('SIGTERM');await new Promise(r=>{const t=setTimeout(()=>{try{s.child.kill('SIGKILL')}catch{};r()},3000);s.child.once('exit',()=>{clearTimeout(t);r()})})}}
let s1,s2;
try{
 s1=await start();
 let health=await fetch(s1.base+'/api/health').then(r=>r.json());assert.equal(health.build,'44.1.0-one-flybrain-ui-hotfix');assert.equal(health.flyBrain.engine,'flybrain-dqn-local/1');assert.equal(health.flyBrain.externalBrains,false);
 let r=await fetch(s1.base+'/api/state',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(trained)});assert.equal(r.status,200,await r.text());
 let saved=await fetch(s1.base+'/api/state').then(r=>r.json());assert.equal(saved.version,44);assert.equal(saved.engine,'flybrain-dqn-local/1');assert.ok(saved.modes.fixture.trainingSteps>0);assert.equal(new Learner(saved).choose('fixture',features,context,actions,{policyVariant:'learned',frozenEvaluation:true}).selectedAction.id,'good');
 await stop(s1);s1=null;
 s2=await start();
 saved=await fetch(s2.base+'/api/state').then(r=>r.json());assert.equal(saved.version,44);assert.equal(saved.engine,'flybrain-dqn-local/1');assert.ok(saved.modes.fixture.trainingSteps>0,'training steps must survive restart');assert.equal(new Learner(saved).choose('fixture',features,context,actions,{policyVariant:'learned',frozenEvaluation:true}).selectedAction.id,'good','learned action must survive real server restart');
 console.log(`V44 SERVER PERSISTENCE OK · ${saved.modes.fixture.trainingSteps} gradient updates survived restart`);
} finally {if(s1)await stop(s1);if(s2)await stop(s2);await fsp.rm(tmp,{recursive:true,force:true});}
