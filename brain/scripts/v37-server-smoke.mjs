import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fsp from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const tmp=await fsp.mkdtemp(path.join(os.tmpdir(),'brain-v37-')),data=path.join(tmp,'data'),logs=path.join(tmp,'logs');await fsp.mkdir(data,{recursive:true});await fsp.mkdir(logs,{recursive:true});
const child=spawn(process.execPath,['scripts/server.mjs'],{cwd:ROOT,env:{...process.env,FLYBOX_DISABLE_JEV:'1',TYPESAFE_API_KEY:'',AI_GATEWAY_API_KEY:'',JLB_LAVA_TOKEN:'',GITHUB_TOKEN:'',GH_TOKEN:'',FLYBOX_DATA_DIR:data,FLYBOX_LOG_DIR:logs},stdio:['ignore','pipe','pipe']});
let stdout='',stderr='',port=0;child.stdout.on('data',d=>{stdout+=d;const m=stdout.match(/FLYBOX_PORT=(\d+)/);if(m)port=Number(m[1])});child.stderr.on('data',d=>stderr+=d);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(let i=0;i<80&&!port;i++)await sleep(50);if(!port){child.kill('SIGKILL');throw Error('server did not start: '+stderr+' '+stdout)}
const base=`http://127.0.0.1:${port}`;
const get=async u=>{const r=await fetch(base+u);assert.ok(r.ok,`${u}: ${r.status}`);return r.json()};
const post=async(u,v)=>{const r=await fetch(base+u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(v)});const j=await r.json();assert.ok(r.ok,`${u}: ${r.status} ${JSON.stringify(j)}`);return j};
try{
 const health=await get('/api/health');assert.equal(health.build,'37.0.0-real-provider-execution-evidence');assert.equal(health.jev.configured,false);assert.equal(health.lava.configured,false);assert.equal(health.github.mode,'read-only');
 const skills=await get('/api/skills');assert.equal(skills.schema,'project-brain.skill-registry/2');assert.equal(skills.skills.length,6);assert.equal(skills.skills.find(x=>x.id==='lava')?.health,'manual-bridge');assert.ok(skills.skills.find(x=>x.id==='lava')?.evidence.includes('structured-result'));const lavaHealth=await get('/api/lava/bridge/health');assert.equal(lavaHealth.configured,false);const ghStatus=await get('/api/coding/github/status');assert.equal(ghStatus.mode,'read-only');const codingEmpty=await get('/api/coding/evidence');assert.equal(codingEmpty.evidence.length,0);
 const broker=await get('/api/model-broker/status');assert.ok(broker.benchmarks>=2);assert.ok(broker.profiles.some(x=>x.model==='qwen3:8b'&&x.benchmark?.passRate===1));
 let a=await post('/api/brain/inbox',{text:'Отправь письмо клиенту и поставь встречу в календарь',source:'v36-smoke'});assert.equal(a.task.executor,'lava');assert.ok(a.task.decisionId);assert.equal(typeof a.task.baselineAgreement,'boolean');assert.match(a.lavaItem.schemaVersion,/action-envelope\/2/);assert.match(a.lavaItem.fingerprint,/^[a-f0-9]{64}$/);
 let metrics=await get('/api/jev/metrics');assert.ok(metrics.total>=1);assert.ok(metrics.byProvider['local-fallback']?.decisions>=1);
 let memory=await get('/api/knowledge/status');assert.equal(memory.count,0);assert.equal(memory.integrity,'verified');
 const id=a.lavaItem.id;await post('/api/lava/transition',{id,status:'approved'});await post('/api/lava/ack',{id});let f=await post('/api/lava/finish',{id,status:'done',result:'Письмо и встреча выполнены в тестовом lifecycle без внешней отправки.'});assert.equal(f.item.status,'completed');f=await post('/api/lava/finish',{id,status:'done',result:'Проверено человеком: lifecycle завершён; это только smoke-данные.'});assert.equal(f.item.status,'verified');
 memory=await get('/api/knowledge/status');assert.equal(memory.count,1);assert.equal(memory.entries[0].outcome,'verified-success');assert.equal(memory.integrity,'verified');
 let task=(await get('/api/brain/tasks')).tasks.find(x=>x.id===a.task.id);assert.equal(task.status,'done');assert.equal(task.verification,'user-verified');
 const b=await post('/api/brain/inbox',{text:'Отправь второе тестовое письмо для проверки failure feedback',source:'v36-smoke'});assert.equal(b.task.executor,'lava');await post('/api/lava/transition',{id:b.lavaItem.id,status:'approved'});await post('/api/lava/ack',{id:b.lavaItem.id});await post('/api/lava/finish',{id:b.lavaItem.id,status:'failed',result:'Тестовый исполнитель вернул подтверждённую ошибку без внешнего действия.'});
 memory=await get('/api/knowledge/status');assert.equal(memory.count,2);assert.ok(memory.entries.some(x=>x.outcome==='failed'));
 metrics=await get('/api/jev/metrics');assert.ok(metrics.verifiedSuccess>=1);assert.ok(metrics.failed>=1);const g=metrics.byProvider['local-fallback'];assert.ok(g);assert.ok(g.downstreamSuccess>0&&g.downstreamSuccess<1);
 const c=await post('/api/brain/inbox',{text:'Project Brain: обновить README для decision fabric',source:'v36-smoke'});await post('/api/brain/task-status',{id:c.task.id,status:'done'});memory=await get('/api/knowledge/status');assert.equal(memory.count,2,'manual unverified close must not become Knowledge Vault fact');
 console.log('PASS v37 server smoke: decisionId → manual Lava verified/failed feedback → Jev metrics → Knowledge Vault; provider/driver/GitHub statuses + broker profiles + skill registry.');
}finally{child.kill('SIGTERM');await sleep(80);try{child.kill('SIGKILL')}catch{}await fsp.rm(tmp,{recursive:true,force:true})}
