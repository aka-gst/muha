import {test} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import fsp from 'node:fs/promises';
import {createWorkflowLab,suitesFor} from './workflow-lab.mjs';

const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
let sandbox,root,data,db,lab,logs;
const prep=async()=>{
 sandbox=await fsp.mkdtemp(path.join(os.tmpdir(),'workflow-lab-test-'));
 root=path.join(sandbox,'brain');data=path.join(root,'data');logs=[];
 await fsp.mkdir(path.join(root,'scripts'),{recursive:true});await fsp.mkdir(path.join(sandbox,'gateway','src','local_agent_gateway'),{recursive:true});await fsp.mkdir(data,{recursive:true});
 await fsp.writeFile(path.join(root,'scripts','server.mjs'),'export const ok = true;\n');
 await fsp.writeFile(path.join(sandbox,'gateway','pyproject.toml'),'[project]\nname="fake-test"\n');
 await fsp.writeFile(path.join(sandbox,'gateway','src','local_agent_gateway','app.py'),'x = 10\n');
 await fsp.writeFile(path.join(sandbox,'gateway','src','local_agent_gateway','main.py'),'y = 11\n');
 db={tasks:[{id:'task-1',text:'Fix the gateway response',project:'project-brain',status:'open',priority:7,action:'fix',provider:'local-fallback'},{id:'task-gw',text:'Fix gateway',project:'gateway',status:'open'}]};
 lab=createWorkflowLab({root,data,readTasks:async()=>structuredClone(db),saveTasks:async x=>{db=x},appendLog:async x=>{logs.push(x)}});
};
const clean=async()=>fsp.rm(sandbox,{recursive:true,force:true});

test('only fixed suites, with explicit IDs and strict no shell',async t=>{
 await prep();t.after(clean);
 const suites=suitesFor(root);assert.equal(suites.length,6);
 await assert.rejects(lab.runSuite('bash -c rm'),/Unknown fixed/);
 const ok=await lab.runSuite('brain-syntax');assert.equal(ok.evidence.status,'passed');
 assert.equal(ok.evidence.project,'project-brain');assert.equal(ok.evidence.inputs.files[0].sha256,sha('export const ok = true;\n'));
 const stat=await lab.status();assert.equal(stat.integrity,'verified');assert.equal(stat.count,1);
 assert.equal(stat.latest[0].sha256,ok.evidence.hash);
});

test('explicit attachment never marks task done, and binds proper project',async t=>{
 await prep();t.after(clean);
 const check=await lab.runSuite('brain-syntax');
 await assert.rejects(lab.attach({taskId:'task-gw',evidenceId:check.evidence.id}),/do not match/);
 const attached=await lab.attach({taskId:'task-1',evidenceId:check.evidence.id});
 assert.equal(attached.task.status,'open');assert.equal(attached.task.qaEvidence.length,1);
 const repeated=await lab.attach({taskId:'task-1',evidenceId:check.evidence.id});assert.equal(repeated.duplicate,true);
 assert.equal((await lab.readLedger()).records.length,2);
 const text=await lab.handoff('task-1');assert.match(text,/Codex \/ GitHub handoff/);assert.match(text,/SHA-256/);assert.match(text,/task-1/);
});

test('failed check cannot attach to task',async t=>{
 await prep();t.after(clean);await fsp.writeFile(path.join(root,'scripts','server.mjs'),'export no = ;\n');
 const failed=await lab.runSuite('brain-syntax');assert.equal(failed.evidence.status,'failed');
 await assert.rejects(lab.attach({taskId:'task-1',evidenceId:failed.evidence.id}),/Only passed/);
});

test('a changed source changes input SHA, prior proof stays historical',async t=>{
 await prep();t.after(clean);const a=await lab.runSuite('brain-syntax');
 await fsp.writeFile(path.join(root,'scripts','server.mjs'),'export const changed = 99;\n');
 const b=await lab.runSuite('brain-syntax');assert.equal(a.evidence.status,'passed');assert.equal(b.evidence.status,'passed');
 assert.notEqual(a.evidence.inputs.sha256,b.evidence.inputs.sha256);
 const history=await lab.readLedger();assert.equal(history.ok,true);assert.equal(history.records.length,2);
});

test('ledger refuses tampering and does not accept new evidence when invalid',async t=>{
 await prep();t.after(clean);await lab.runSuite('brain-syntax');
 const file=path.join(data,'qa-evidence-ledger.ndjson');let lines=(await fsp.readFile(file,'utf8')).split('\n');
 const item=JSON.parse(lines[0]);item.status='passed-but-altered';lines[0]=JSON.stringify(item);await fsp.writeFile(file,lines.join('\n'));
 const check=await lab.status();assert.equal(check.integrity,'broken');
 await assert.rejects(lab.runSuite('brain-syntax'),/Evidence ledger invalid/);
});

test('Gateway Python syntax check is real parser, not model output',async t=>{
 await prep();t.after(clean);
 const out=await lab.runSuite('gateway-syntax');assert.equal(out.evidence.status,'passed');assert.match(out.evidence.execution.output,/Python modules parsed/);
 await fsp.writeFile(path.join(sandbox,'gateway','src','local_agent_gateway','main.py'),'def :\n');
 const bad=await lab.runSuite('gateway-syntax');assert.equal(bad.evidence.status,'failed');assert.match(bad.evidence.execution.output,/SyntaxError/);
});
