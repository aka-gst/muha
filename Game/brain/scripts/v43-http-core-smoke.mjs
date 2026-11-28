import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const tmp=await fsp.mkdtemp(path.join(os.tmpdir(),'brain-v44-http-'));
const data=path.join(tmp,'data'),logs=path.join(tmp,'logs'),home=path.join(tmp,'home');await Promise.all([data,logs,home].map(x=>fsp.mkdir(x,{recursive:true})));
const env={...process.env,FLYBOX_DATA_DIR:data,FLYBOX_LOG_DIR:logs,HOME:home,TYPESAFE_API_KEY:'',AI_GATEWAY_API_KEY:'',LAVA_ACTION_URL:'',LAVA_ACTION_TOKEN:'',GITHUB_TOKEN:'',PYTHONDONTWRITEBYTECODE:'1'};
const child=spawn(process.execPath,[path.join(ROOT,'scripts/server.mjs')],{cwd:ROOT,env,stdio:['ignore','pipe','pipe']});let out='',err='',base='';
const waitBase=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('server timeout '+err.slice(-500))),15000);child.stdout.on('data',d=>{out+=d;const m=out.match(/FLYBOX_PORT=(\d+)/);if(m&&!base){base=`http://127.0.0.1:${m[1]}`;clearTimeout(timer);resolve(base)}});child.stderr.on('data',d=>err+=d);child.on('exit',c=>{if(!base){clearTimeout(timer);reject(Error('server exited '+c+' '+err.slice(-800)))}})});
async function j(url,opt={}){const r=await fetch(base+url,opt),t=await r.text();let x;try{x=JSON.parse(t)}catch{x={raw:t}};assert.ok(r.ok,`${url} HTTP ${r.status}: ${t.slice(0,500)}`);return x}
try{
 await waitBase;
 const health=await j('/api/health');assert.equal(health.build,'56.0.0-school-insight');assert.equal(health.state,'data/flybrain.json');assert.equal(health.log,'logs/flybox-session.ndjson');
 const created=await j('/api/brain/inbox',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text:'Inspect local adapter and prepare a focused test',source:'v44-http-smoke'})});const id=created.task.id;assert.ok(id);
 const run=await j('/api/core/run?taskId='+encodeURIComponent(id));assert.equal(run.run.id,'brain-'+id);assert.equal(run.graph.nodes.find(x=>x.id==='route').status,'succeeded');assert.equal(run.graph.nodes.find(x=>x.id==='capability_gate').status,'succeeded');
 const cap=await j('/api/core/capabilities?target=flybox');assert.equal(cap.target,'flybox');assert.equal(typeof cap.manifest.summary.risk_score,'number');
 await j('/api/brain/task-status',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,status:'done'})});
 const after=await j('/api/core/run?taskId='+encodeURIComponent(id));assert.equal(Object.keys(after.memory||{}).length,0,'unverified manual close must not create core verified memory');
 const status=await j('/api/core/status');assert.ok(status.ago.runs>=1);assert.equal(status.ago.approvedMemory,0);
 console.log('V45 HTTP CORE PASS · Inbox→AGO graph→CapaTrail; unverified close creates no verified memory');
}finally{try{child.kill('SIGTERM')}catch{};await new Promise(r=>setTimeout(r,250));if(!child.killed)try{child.kill('SIGKILL')}catch{};await fsp.rm(tmp,{recursive:true,force:true})}
