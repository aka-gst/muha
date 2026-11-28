import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const tmp=await fsp.mkdtemp(path.join(os.tmpdir(),'flybox-v49-http-')),data=path.join(tmp,'data'),logs=path.join(tmp,'logs'),home=path.join(tmp,'home'),game=path.join(tmp,'game');await Promise.all([data,logs,home,game].map(x=>fsp.mkdir(x,{recursive:true})));
await fsp.writeFile(path.join(game,'index.html'),`<!doctype html><button id="jump">JUMP</button><div id="score">Score: 0</div><div id="lives">Lives: 3</div><script>addEventListener('keydown',e=>{if(e.key==='a'){} if(e.key==='d'){} if(e.code==='Space'){}}); let score=0,lives=3;</script>`);
const env={...process.env,FLYBOX_DATA_DIR:data,FLYBOX_LOG_DIR:logs,HOME:home,TYPESAFE_API_KEY:'',AI_GATEWAY_API_KEY:'',LAVA_ACTION_URL:'',LAVA_ACTION_TOKEN:'',GITHUB_TOKEN:'',PYTHONDONTWRITEBYTECODE:'1'};
const child=spawn(process.execPath,[path.join(ROOT,'scripts/server.mjs')],{cwd:ROOT,env,stdio:['ignore','pipe','pipe']});let out='',err='',base='';
const ready=new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('server timeout '+err.slice(-500))),15000);child.stdout.on('data',d=>{out+=d;const m=out.match(/FLYBOX_PORT=(\d+)/);if(m&&!base){base=`http://127.0.0.1:${m[1]}`;clearTimeout(t);resolve()}});child.stderr.on('data',d=>err+=d);child.on('exit',c=>{if(!base){clearTimeout(t);reject(Error('server exited '+c+' '+err.slice(-500)))}})});
async function j(url,opt={}){const r=await fetch(base+url,opt),t=await r.text();assert.ok(r.ok,`${url}: ${r.status} ${t.slice(0,300)}`);return t?JSON.parse(t):{}}
try{
 await ready;const h=await j('/api/health');assert.equal(h.build,'56.0.0-school-insight');
 const reg=await j('/api/external-games/register-path',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({path:game})});assert.equal(reg.game.entry,'index.html');assert.equal(reg.game.embeddable,true);assert.ok(reg.game.auto.keys.some(x=>x.code==='KeyA'));assert.ok(reg.game.auto.metrics.some(x=>x.kind==='score'));assert.equal(reg.game.auto.policyRisk,false);
 const html=await fetch(base+reg.game.url).then(r=>r.text());assert.match(html,/__FlyBoxAutoProfile/);assert.match(html,/external-adapter\.js/);
 const state=await j('/api/state');state.modes.fixture={outcomes:24,trainingSteps:200,history:[...Array(12)].map((_,i)=>({reward:-.2,ok:false,performance:.2+i*.002})).concat([...Array(12)].map((_,i)=>({reward:.3,ok:true,performance:.75+i*.002}))),revision:1};await j('/api/state',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(state)});const curve=await j('/api/flybrain/learning-curve?mode=fixture');assert.equal(curve.trend.ready,true);assert.equal(curve.trend.state,'up');assert.ok(curve.trend.deltaPoints>20);
 console.log('V49 HTTP AUTO-GAME PASS · folder→entry/actions/reward candidate→injected adapter + learning-curve API');
}finally{if(child.exitCode==null){try{child.kill('SIGTERM')}catch{};await new Promise(resolve=>{let done=false;const finish=()=>{if(done)return;done=true;resolve()};const t=setTimeout(()=>{try{if(child.exitCode==null)child.kill('SIGKILL')}catch{};finish()},2500);child.once('exit',()=>{clearTimeout(t);finish()})})}await fsp.rm(tmp,{recursive:true,force:true})}
