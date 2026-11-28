import {spawn} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url));
const SCRIPT=path.join(HERE,'core_platform.py');
const PY=process.env.PROJECT_BRAIN_PYTHON||process.env.PYTHON||'python3';
function cleanEnv(){const env={...process.env,PYTHONDONTWRITEBYTECODE:'1'};delete env.PYTHONPATH;delete env.PYTHONHOME;return env}
function call(command,payload={},timeoutMs=12000){return new Promise((resolve,reject)=>{const p=spawn(PY,[SCRIPT],{cwd:path.dirname(HERE),env:cleanEnv(),stdio:['pipe','pipe','pipe']});let out='',err='',done=false;const timer=setTimeout(()=>{if(done)return;done=true;try{p.kill('SIGKILL')}catch{};reject(Error(`Core platform timeout: ${command}`))},timeoutMs);p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>err+=d);p.on('error',e=>{if(done)return;done=true;clearTimeout(timer);reject(e)});p.on('close',code=>{if(done)return;done=true;clearTimeout(timer);let data;try{data=JSON.parse(out.trim()||'{}')}catch{reject(Error(`Core platform invalid JSON (${code}): ${(err||out).slice(0,600)}`));return}if(code!==0||data.ok===false){reject(Error(data.error||err||`Core platform exited ${code}`));return}resolve(data)});p.stdin.end(JSON.stringify({command,...payload}))})}
export function createCoreAgentPlatform(){return {
 status:()=>call('status'),
 migrateTasks:tasks=>call('migrate-tasks',{tasks},30000),
 syncTask:(task,migrated=false)=>call('sync-task',{task,migrated}),
 taskEvent:(task,eventType,payload={})=>call('task-event',{task,eventType,payload}),
 approveTask:(task,decision='approved',actor='human',reason='')=>call('approve-task',{task,decision,actor,reason}),
 recordOutcome:(task,outcome,evidence={})=>call('record-outcome',{task,outcome,evidence}),
 runDetail:runId=>call('run-detail',{runId}),
 capabilities:target=>call('capabilities',{target},30000),
 }}
