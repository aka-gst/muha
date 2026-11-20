import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createCoreAgentPlatform} from './core-agent-platform.mjs';
const tmp=await fsp.mkdtemp(path.join(os.tmpdir(),'brain-v43-core-'));
process.env.FLYBOX_DATA_DIR=tmp;
try{
 const core=createCoreAgentPlatform();
 const task={id:'smoke-task',text:'Repair adapter and prove state change',project:'flybox',executor:'flybox',risk:3,status:'open',expectedEvidence:['game-metric','adapter-return'],verification:'unverified',constraints:[]};
 const sync=await core.syncTask(task);assert.equal(sync.run.id,'brain-smoke-task');assert.equal(sync.run.graph_id,'project-brain-task-v43');assert.equal(sync.graph.phase,'execute');assert.equal(sync.graph.nodes.find(x=>x.id==='route').status,'succeeded');assert.equal(sync.graph.nodes.find(x=>x.id==='capability_gate').status,'succeeded');
 const cap=await core.capabilities('flybox');assert.equal(cap.ok,true);assert.equal(cap.target,'flybox');assert.equal(typeof cap.manifest.summary.risk_score,'number');
 const outcome=await core.recordOutcome({...task,status:'done',verification:'tool-verified'},'verified-success',{gameMetric:{before:0,after:1},adapterReturn:'state-changed'});
 assert.equal(outcome.verdict.label,'supported');assert.equal(outcome.packErrors.length,0);
 const st=await core.status();assert.equal(st.ago.runs,1);assert.equal(st.ago.approvedMemory,1);assert.ok(st.eie.verdicts>=2);assert.equal(st.schema,'project-brain.core-platform/1');
 const detail=await core.runDetail('brain-smoke-task');assert.ok(detail.events.some(x=>x.type==='brain.task_outcome'));assert.ok(detail.memory.verified_outcome);assert.equal(detail.run.status,'succeeded');assert.equal(detail.graph.phase,'END_SUCCESS');for(const id of ['route','capability_gate','execute','verify','memory_gate','memory'])assert.equal(detail.graph.nodes.find(x=>x.id===id).status,'succeeded',id+' must complete');
 const coding=await core.capabilities('coding_agent');assert.equal(coding.ok,true);assert.ok(coding.manifest.summary.finding_count>=0);
 const lavaTask={id:'lava-risk',text:'External action requiring explicit approval',project:'project-brain',executor:'lava',risk:8,humanReview:true,status:'open',expectedEvidence:['structured-result','human-or-tool-verification'],verification:'unverified',constraints:['human-review-required']};
 const lavaSync=await core.syncTask(lavaTask);assert.equal(lavaSync.graph.phase,'human_gate');assert.equal(lavaSync.graph.nodes.find(x=>x.id==='human_gate').status,'waiting_approval');
 const approval=await core.approveTask(lavaTask,'approved','smoke-human','explicit test approval');assert.equal(approval.phase,'execute');const lavaDetail=await core.runDetail('brain-lava-risk');assert.equal(lavaDetail.graph.nodes.find(x=>x.id==='human_gate').status,'succeeded');assert.equal(lavaDetail.run.status,'ready_execute');
 const st2=await core.status();assert.equal(st2.ago.runs,2);
 console.log('V43 CORE PLATFORM SMOKE PASS · AGO run/events + CapaTrail capability scan + EIE supported verdict + verified memory');
}finally{await fsp.rm(tmp,{recursive:true,force:true})}
