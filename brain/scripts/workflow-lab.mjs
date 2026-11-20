// Project Brain v31 — deterministic QA workbench + tamper-evident evidence ledger.
// No LLM output, task text, or user-supplied command is ever passed to spawn().
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';

const id=()=>crypto.randomUUID();
const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
const clamp=(x,max)=>String(x??'').slice(0,max);
const SENSITIVE=/\b(?:hf_[a-zA-Z0-9]{10,}|gh[pousr]_[a-zA-Z0-9_]{10,}|github_pat_[a-zA-Z0-9_]{10,}|sk-[a-zA-Z0-9_-]{14,}|Bearer\s+\S{12,})\b/g;
const redact=x=>String(x).replace(SENSITIVE,'[REDACTED]');
function publicError(e){return redact(String(e?.message||e)).slice(0,400)}

export function suitesFor(root){
 const brain=path.resolve(root),gateway=path.resolve(root,'../gateway');
 const py=process.env.JLB_HOME?path.join(process.env.JLB_HOME,'gateway-venv','bin','python'):'python3';
 return [
  {id:'brain-syntax',project:'project-brain',label:'Brain · синтаксис сервера',kind:'static',file:'scripts/server.mjs',cwd:brain,cmd:process.execPath,args:['--check','scripts/server.mjs'],tracked:['scripts/server.mjs'],timeoutMs:15000},
  {id:'brain-workflow',project:'project-brain',label:'Brain · тесты QA/доказательств',kind:'test',file:'scripts/workflow-lab.test.mjs',cwd:brain,cmd:process.execPath,args:['--test','scripts/workflow-lab.test.mjs'],tracked:['scripts/workflow-lab.mjs','scripts/workflow-lab.test.mjs'],timeoutMs:35000},
  {id:'core-platform-v43',project:'project-brain',label:'Core Platform · AGO/EIE/CapaTrail lifecycle',kind:'test',file:'scripts/v43-core-platform-smoke.mjs',cwd:brain,cmd:process.execPath,args:['scripts/v43-core-platform-smoke.mjs'],tracked:['scripts/core-agent-platform.mjs','scripts/core_platform.py','scripts/v43-core-platform-smoke.mjs','vendor/core-platform/ago/ago/repository.py','vendor/core-platform/eie/src/eie/engine.py','vendor/core-platform/capatrail/src/capatrail/scanner.py'],timeoutMs:45000},
  {id:'neon-lines-rules-check',project:'neon-lines',label:'Neon Lines · environment rules only',kind:'test',file:'games/neon-lines/tests-native.mjs',cwd:brain,cmd:process.execPath,args:['games/neon-lines/tests-native.mjs'],tracked:['games/neon-lines/game.js','games/neon-lines/lines-rules.mjs','games/neon-lines/flybox-adapter.mjs','games/neon-lines/tests-native.mjs'],timeoutMs:45000},
  {id:'gateway-syntax',project:'gateway',label:'Gateway · разбор Python AST',kind:'static',file:'src/local_agent_gateway',cwd:gateway,cmd:'python3',args:['-B','-c',`import ast,pathlib,sys\np=pathlib.Path('src/local_agent_gateway')\nfiles=list(p.rglob('*.py'))\nassert files, 'Missing gateway source'\nfor f in files: ast.parse(f.read_text(encoding='utf8'),filename=str(f))\nprint(f'OK: {len(files)} Python modules parsed; imports, models and inference were NOT exercised')`],tracked:['pyproject.toml','src/local_agent_gateway/app.py','src/local_agent_gateway/main.py'],timeoutMs:20000},
  {id:'gateway-pytest',project:'gateway',label:'Gateway · настоящие API-тесты (pytest)',kind:'test',file:'tests/test_gateway.py',cwd:gateway,cmd:py,args:['-m','pytest','-q','tests/test_gateway.py','tests/test_config.py','tests/test_main.py'],tracked:['pyproject.toml','tests/test_gateway.py','tests/test_config.py','tests/test_main.py'],timeoutMs:120000},
 ];
}

function safeEnvironment(){
 const env={};for(const [key,value] of Object.entries(process.env)){
  if(/(?:TOKEN|SECRET|PASSWORD|PRIVATE|API_KEY|AUTH|CREDENTIAL|^JLB_|^AI_GATEWAY_)/i.test(key))continue;
  if(/^(NODE_OPTIONS|PYTHONPATH|PYTHONSTARTUP|PYTHONINSPECT|PYTHONBREAKPOINT|BASH_ENV|ENV)$/i.test(key))continue;
  env[key]=value;
 }
 env.PYTHONDONTWRITEBYTECODE='1';
 return env;
}

async function trackedHash(spec){
 const items=[];
 for(const rel of spec.tracked){
  const filename=path.resolve(spec.cwd,rel);
  const base=path.resolve(spec.cwd)+path.sep;
  if(!filename.startsWith(base))throw Error('Refusing path outside fixed suite folder');
  const bytes=await fsp.readFile(filename);items.push({name:rel,sha256:digest(bytes),bytes:bytes.length});
 }
 return {files:items,sha256:digest(JSON.stringify(items))};
}

function boundedProcess(spec){return new Promise(resolve=>{
 let exited=false, timedOut=false, output='', length=0, more=0, error='', code=null, signal=null;
 const h=crypto.createHash('sha256'),started=Date.now();
 const cmd=(spec.id==='gateway-pytest'&&spec.cmd.includes('/gateway-venv/')?spec.cmd:spec.cmd);
 let proc;
 try{proc=spawn(cmd,spec.args,{cwd:spec.cwd,env:safeEnvironment(),shell:false,stdio:['ignore','pipe','pipe']});}
 catch(e){resolve({status:'failed',exitCode:null,timedOut:false,output:publicError(e),outputHash:digest(''),durationMs:Date.now()-started});return;}
 let timer=setTimeout(()=>{timedOut=true;try{proc.kill('SIGKILL')}catch{}},spec.timeoutMs);
 const feed=(data,stream)=>{
  h.update(stream);h.update(data);length+=data.length;
  if(output.length<18000){output+=data.toString('utf8').slice(0,Math.max(0,18000-output.length));}
  else more+=data.length;
 };
 proc.stdout?.on('data',v=>feed(v,'stdout:'));
 proc.stderr?.on('data',v=>feed(v,'stderr:'));
 proc.on('error',e=>{error=publicError(e)});
 proc.on('close',(c,s)=>{
  if(exited)return;exited=true;clearTimeout(timer);code=c;signal=s;
  const result=redact(output).slice(0,16000)+(more?'\n[OUTPUT TRUNCATED]':'');
  resolve({status:c===0&&!timedOut&&!error?'passed':'failed',exitCode:c,signal,timedOut,output:error?`${error}\n${result}`:result,outputHash:h.digest('hex'),bytes:length,durationMs:Date.now()-started});
 });
 });}

export function createWorkflowLab({root,data,readTasks,saveTasks,appendLog}){
 const specs=suitesFor(root),file=path.join(data,'qa-evidence-ledger.ndjson');
 let running=null,writeLock=Promise.resolve();
 async function readLedger(){
  let raw;try{raw=await fsp.readFile(file,'utf8')}catch(e){if(e.code==='ENOENT')return {records:[],ok:true,head:null};throw e}
  let prev=null;const records=[];
  for(const line of raw.split('\n')){
   if(!line.trim())continue;
   let item;try{item=JSON.parse(line)}catch{return {records,ok:false,error:'Malformed ledger entry',head:prev}}
   const {hash,...base}=item;
   if(item.previousHash!==prev||hash!==digest(JSON.stringify(base)))return {records,ok:false,error:`Broken SHA-256 chain at item ${records.length+1}`,head:prev};
   records.push(item);prev=hash;
  }
  return {records,ok:true,head:prev};
 }
 async function appendEvidence(value){
  // A single append queue also serializes read -> hash -> append for parallel browser actions.
  const run=writeLock.then(async()=>{
   const history=await readLedger();if(!history.ok)throw Error(`Evidence ledger invalid: ${history.error}`);
   const bare={...value,previousHash:history.head};const record={...bare,hash:digest(JSON.stringify(bare))};
   await fsp.appendFile(file,JSON.stringify(record)+'\n',{mode:0o600});
   return record;
  });writeLock=run.catch(()=>{});return run;
 }
 async function status(){
  const history=await readLedger(),last=[...history.records].reverse();
  return {ok:history.ok,integrity:history.ok?'verified':'broken',integrityError:history.error||'',head:history.head,running,available:specs.map(s=>({id:s.id,project:s.project,label:s.label,kind:s.kind,timeoutMs:s.timeoutMs})),latest:last.slice(0,24).map(publicItem),count:history.records.length};
 }
 function publicItem(x){return {id:x.id,at:x.at,kind:x.kind,status:x.status,project:x.project,suite:x.suite,label:x.label,sha256:x.hash,inputSha256:x.inputs?.sha256,outputSha256:x.execution?.outputHash,exitCode:x.execution?.exitCode,durationMs:x.execution?.durationMs,timedOut:x.execution?.timedOut,taskId:x.taskId||null,summary:x.summary||''};}
 async function runSuite(suiteId){
  const spec=specs.find(x=>x.id===suiteId);if(!spec)throw Error('Unknown fixed QA suite');
  if(running)throw Error(`QA is already running: ${running.suite}`);
  running={suite:spec.id,startedAt:new Date().toISOString()};
  try{
   const inputs=await trackedHash(spec);
   const execution=await boundedProcess(spec);
   const record=await appendEvidence({id:id(),at:new Date().toISOString(),kind:'qa-run',status:execution.status,project:spec.project,suite:spec.id,label:spec.label,inputs,execution,summary:execution.status==='passed'?'Фиксированная проверка завершилась успешно. Это не подтверждает качество всех функций.':`Фиксированная проверка не прошла${execution.timedOut?' (timeout)':''}.`});
   await appendLog({event:'workflow-qa-run',suite:spec.id,project:spec.project,sha256:record.hash,status:record.status,durationMs:execution.durationMs});
   return {ok:true,evidence:record};
  }finally{running=null}
 }
 async function attach({taskId,evidenceId}){
  const ledger=await readLedger();if(!ledger.ok)throw Error('Invalid ledger, cannot attach evidence');
  const evidence=ledger.records.find(x=>x.id===evidenceId&&x.kind==='qa-run');
  if(!evidence||evidence.status!=='passed')throw Error('Only passed QA evidence can be attached');
  const db=await readTasks(),task=db.tasks.find(t=>t.id===taskId);
  if(!task)throw Error('Task not found');
  if(task.project!==evidence.project)throw Error('Task and QA project do not match');
  const existing=Array.isArray(task.qaEvidence)?task.qaEvidence:[];
  if(existing.some(e=>e.id===evidence.id))return {ok:true,duplicate:true,task,evidence:publicItem(evidence)};
  const attachment={id:evidence.id,at:new Date().toISOString(),sha256:evidence.hash,suite:evidence.suite,status:evidence.status};
  const entry=await appendEvidence({id:id(),at:new Date().toISOString(),kind:'task-evidence-link',status:'linked',project:task.project,taskId:task.id,qaEvidenceId:evidence.id,qaEvidenceHash:evidence.hash,summary:'Human explicitly attached an existing QA pass to a task. Task status is unchanged.'});
  task.qaEvidence=[...existing.slice(-14),attachment];task.updatedAt=new Date().toISOString();await saveTasks(db);
  await appendLog({event:'workflow-task-evidence-attached',taskId:task.id,evidenceId:evidence.id,sha256:evidence.hash,ledgerId:entry.id});
  return {ok:true,task,evidence:publicItem(evidence)};
 }
 async function fullEvidence(evidenceId){
  const ledger=await readLedger();if(!ledger.ok)throw Error('Evidence ledger integrity failed');
  const item=ledger.records.find(x=>x.id===evidenceId);if(!item)throw Error('Evidence not found');return {integrity:'verified',head:ledger.head,evidence:item};
 }
 async function handoff(taskId){
  const tasks=await readTasks(),task=tasks.tasks.find(t=>t.id===taskId);if(!task)throw Error('Task not found');
  const ledger=await readLedger(),attached=(task.qaEvidence||[]).map(e=>ledger.records.find(r=>r.id===e.id&&r.hash===e.sha256)).filter(Boolean);
  if(!ledger.ok)throw Error('Evidence ledger is damaged; cannot make a verified handoff');
  const lines=[`# Codex / GitHub handoff — ${task.project}`,``, `- Task ID: ${task.id}`,`- Task: ${task.text.replace(/\s+/g,' ').slice(0,1600)}`,`- Route: ${task.provider||'unknown'} / ${task.action||'unknown'} / ${task.executor||'human'}`,`- Priority: ${task.priority||'unknown'}/10; risk: ${task.risk||'unknown'}/10`,`- Current task status: ${task.status}`,`- GitHub repository: https://github.com/aka-gst/local-agent-gateway (for gateway tasks; check actual repository for other projects)`,``,`## Suggested guarded workflow`,``,`1. Read and reproduce the task in a separate branch (do not change main directly).`,`2. Implement the minimal fix; do not copy credentials or local state to Git.`,`3. Run the relevant test suites and attach real output, test exit code and commit SHA.`,`4. Open a PR; a human reviews before merge or external actions.`,`5. Report back to Project Brain. A PR draft is not evidence of a deployed fix.`,``,`## QA evidence attached by a human`,``,...(attached.length?attached.map(x=>`- ${x.label}: ${x.status}; SHA-256 ${x.hash}; ${x.at}; code inputs ${x.inputs?.sha256}`):['- None. Local LLM review alone is not a test.']),``,`## Notes`,``,`- Jev routes tasks; it does not execute shell or merge PRs.`,`- Lava remains manual unless an authenticated loopback Action Driver is explicitly configured; a driver completion without evidence is not verified.`,`- For coding tasks, report repo + commit SHA + PR URL back to Brain; the read-only GitHub verifier can confirm artifact existence and check-runs without writing to GitHub.
- Attached QA evidence only confirms the named check, not the whole task.`,`- Evidence ledger SHA-256 head: ${ledger.head||'(empty)'}`,``];
  return lines.join('\n');
 }
 return {status,runSuite,attach,fullEvidence,handoff,readLedger};
}
