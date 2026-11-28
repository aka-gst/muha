import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import crypto from 'node:crypto';
import os from 'node:os';
import {bridgeHealth,bridgeChat,getBridgeConfig} from './gateway-bridge.mjs';
import {createWorkflowLab} from './workflow-lab.mjs';
import {createModelBroker} from './model-broker.mjs';
import {skill,publicSkillRegistry} from './skill-registry.mjs';
import {createKnowledgeVault} from './knowledge-vault.mjs';
import {createJevProvider,answerProbability} from './jev-provider.mjs';
import {createLavaBridge} from './lava-bridge.mjs';
import {createGitHubEvidence} from './github-evidence.mjs';
import {createEvaluationArena} from './evaluation-arena.mjs';
import {createQaObservatory} from './qa-observatory.mjs';
import {createSkillTruth} from './skill-truth.mjs';
import {createCoreAgentPlatform} from './core-agent-platform.mjs';
import {buildAutoProfile} from './game-folder-discovery.mjs';
import {learningTrend} from '../core/learning-curve.js';

const BUILD='56.0.0-school-insight';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
async function loadLocalEnv(){
 try{
  const raw=await fsp.readFile(path.join(ROOT,'.env'),'utf8');
  for(const line of raw.split(/\r?\n/)){
   const s=line.trim();if(!s||s.startsWith('#'))continue;
   const i=s.indexOf('=');if(i<1)continue;
   const key=s.slice(0,i).trim();let value=s.slice(i+1).trim();
   if((value.startsWith('"')&&value.endsWith('"'))||(value.startsWith("'")&&value.endsWith("'")))value=value.slice(1,-1);
   if(key&&!process.env[key])process.env[key]=value;
  }
 }catch{}
}
await loadLocalEnv();
const jevProvider=createJevProvider();
const jevConfigured=()=>jevProvider.configured();
const jevStatus=()=>jevProvider.status();

function localMetaDecision(s={}){
 const m=s.metrics||{},l=s.learner||{},out=Number(l.outcomes)||0,dec=Number(l.decisions)||0,ratio=dec?out/Math.max(1,dec):1;
 const success=Number(m.success),perf=Number(m.performance),trend=Number(m.rewardTrend)||0,revisit=Number(m.revisit);
 let nextStep='continue_learning',reason='local fallback: продолжать обучение';
 if(dec>=12&&ratio<.45){nextStep='debug_runtime';reason='решения редко превращаются в подтверждённые исходы'}
 else if(out>=40&&success>=88&&perf>=82&&trend>=-.04){nextStep='increase_curriculum';reason='режим стабильно освоен'}
 else if(out>=20&&trend<-.08){nextStep='change_strategy';reason='качество устойчиво ухудшается'}
 else if(out>=30&&revisit<25){nextStep='simplify_state';reason='контексты почти не повторяются'}
 const transfer=s.transferCandidates?.[0]?.id||'none';
 return {provider:'local-fallback',model:null,masteredProbability:nextStep==='increase_curriculum'?.97:(success>=70&&perf>=65?.58:.12),needsStrategyChangeProbability:nextStep==='change_strategy'?.90:(nextStep==='debug_runtime'?.72:.22),nextStep,transferSkill:transfer,reason};
}

async function jevMetaDecision(state){
 if(!jevProvider.canCall())return {...localMetaDecision(state),providerStatus:jevStatus().status};
 const payload={
  state,
  questions:{
   mastered:{type:'noul',instructions:'Has this game mode been learned well enough that FlyBox should stop treating it as basic practice and advance the curriculum? Use objective metrics, evidence volume and trend.'},
   needsStrategyChange:{type:'noul',instructions:'Should FlyBox change its current learning strategy because progress is stalled or degrading, rather than simply collecting more of the same experience?'},
   nextStep:{type:'choice',instructions:'Choose the best meta-level next step. Do not choose individual game controls.',criteria:{
    continue_learning:'Keep the current curriculum and gather more outcomes.',
    change_strategy:'Keep the task but change exploration, macros, reward shaping, or policy strategy.',
    increase_curriculum:'The current task is sufficiently mastered; increase difficulty or move to the next curriculum stage.',
    simplify_state:'State space is too fragmented; simplify or discretize observations before further learning.',
    debug_runtime:'The main problem looks like adapter/runtime/instrumentation failure rather than learning.',
    pause_review:'Evidence is contradictory or risky; pause automated progression for human review.'
   }},
   transferSkill:{type:'choice',instructions:'Choose one existing cross-game skill worth trying in this mode, or none if transfer is not justified.',criteria:{
    none:'No existing skill is clearly applicable.',escape_stuck:'Recovery from no-progress, obstacle, wall or stuck situations.',navigation:'Goal-directed movement through space.',timing:'Precise action near a timing window.',prediction:'Predict an external outcome before acting.',sequence_planning:'Follow or learn a multi-step action sequence.',goal_motion:'Move a body toward a goal while preserving stability.'
   }}
  }
 };
 try{
  const result=await jevProvider.request(payload,6500),a=result.data.answers||{},fallback=localMetaDecision(state);
  return {provider:'jev',providerKind:result.providerKind,model:result.model,masteredProbability:answerProbability(a.mastered),needsStrategyChangeProbability:answerProbability(a.needsStrategyChange),nextStep:a.nextStep?.choice||fallback.nextStep,transferSkill:a.transferSkill?.choice||fallback.transferSkill,reason:'Jev typed meta-decision',latencyMs:result.latencyMs,requestId:result.requestId};
 }catch(e){return {...localMetaDecision(state),providerStatus:jevStatus().status,error:String(e?.message||e)}}
}
const DATA=process.env.FLYBOX_DATA_DIR?path.resolve(process.env.FLYBOX_DATA_DIR):path.join(ROOT,'data'),LOGS=process.env.FLYBOX_LOG_DIR?path.resolve(process.env.FLYBOX_LOG_DIR):path.join(ROOT,'logs'),ARCHIVE=path.join(LOGS,'archive');
const STATE=path.join(DATA,'flybrain.json'),SESSION=path.join(LOGS,'flybox-session.ndjson'),NEON_LIVE=path.join(DATA,'neon-lines-live-episodes.ndjson'),SKILL_EVAL=path.join(DATA,'skill-evaluation.ndjson'),JEV_LEDGER=path.join(DATA,'jev-decision-ledger.ndjson'),CODING_EVIDENCE=path.join(DATA,'coding-evidence.ndjson');
const sessionId=crypto.randomUUID(),startedAt=Date.now();let requestSeq=0,requestCount=0,errorCount=0;
await Promise.all([DATA,LOGS,ARCHIVE].map(p=>fsp.mkdir(p,{recursive:true})));
const blank=()=>({version:44,build:BUILD,engine:'flybrain-dqn-local/1',createdAt:new Date().toISOString(),updatedAt:null,modes:{},meta:{version:1,skills:{},mastery:{},decisions:[],updatedAt:null},migration:{legacyBrainsUsed:false,note:'ONE FlyBrain schema v44; v47 build keeps compatible learned weights and never imports external brains'}});
try{await fsp.access(STATE)}catch{await fsp.writeFile(STATE,JSON.stringify(blank(),null,2)+'\n')}
try{const st=await fsp.stat(SESSION);if(st.size){const stamp=new Date().toISOString().replace(/[:.]/g,'-');await fsp.rename(SESSION,path.join(ARCHIVE,`flybox-session-${stamp}.ndjson`))}}catch{}
await fsp.writeFile(SESSION,'');
let logLock=Promise.resolve(),writeLock=Promise.resolve();
async function rotateLogIfNeeded(){try{const st=await fsp.stat(SESSION);if(st.size<24_000_000)return;const stamp=new Date().toISOString().replace(/[:.]/g,'-');await fsp.rename(SESSION,path.join(ARCHIVE,`flybox-session-${stamp}.ndjson`));await fsp.writeFile(SESSION,'')}catch{}}
function appendLog(payload){const run=logLock.then(async()=>{await rotateLogIfNeeded();const arr=Array.isArray(payload)?payload:[payload];let out='',neon='',skillEval='';for(const e of arr.slice(-1000)){const obj=e&&typeof e==='object'?{...e}:{message:String(e)};if(!obj.ts)obj.ts=new Date().toISOString();obj.serverTs=new Date().toISOString();obj.serverSession=obj.serverSession||sessionId;obj.appBuild=BUILD;if(!obj.build||/^2[45]\.|^3[45]\./.test(String(obj.build)))obj.componentBuild=obj.build||null,obj.build=BUILD;out+=JSON.stringify(obj)+'\n';if(obj.event==='game-lines-episode-complete'&&obj.mode==='neon-lines'){const row={ts:obj.ts,serverTs:obj.serverTs,serverSession:obj.serverSession||sessionId,build:BUILD,clientSession:obj.clientSession||'',pageId:obj.pageId||'',episode:Number(obj.episode)||0,policyVersion:Number(obj.policyVersion)||0,evaluationMode:['learned','zero'].includes(String(obj.evaluationMode||''))?String(obj.evaluationMode):'auto',score:Number(obj.score)||0,lines:Number(obj.lines)||0,turns:Number(obj.turns)||0,free:Number(obj.free)||0,invalidMoves:Number(obj.invalidMoves)||0,scoringMoves:Number(obj.scoringMoves)||0,transitions:Number(obj.transitions)||0,brainEngine:'flybrain-dqn-local/1',policySources:{flybrain:Number(obj.transitions)||0},gameOver:!!obj.gameOver,noLegalMoves:!!obj.noLegalMoves};neon+=JSON.stringify(row)+'\n'}if(obj.event==='skill-evaluation-sample'&&obj.mode&&['learned','zero'].includes(String(obj.policyMode||''))){const row={ts:obj.ts,serverTs:obj.serverTs,serverSession:obj.serverSession||sessionId,build:BUILD,clientSession:obj.clientSession||'',mode:String(obj.mode),decisionId:String(obj.id||''),policyMode:String(obj.policyMode),learningRevision:44,brainEngine:'flybrain-dqn-local/1',performance:Number.isFinite(Number(obj.performance))?Number(obj.performance):null,reward:Number(obj.reward)||0,success:typeof obj.success==='boolean'?obj.success:null,terminal:!!obj.terminal,summary:String(obj.summary||'').slice(0,180)};skillEval+=JSON.stringify(row)+'\n'}}if(out)await fsp.writeFile(SESSION,out,{flag:'a'});if(neon)await fsp.writeFile(NEON_LIVE,neon,{flag:'a'});if(skillEval)await fsp.writeFile(SKILL_EVAL,skillEval,{flag:'a'})});logLock=run.catch(()=>{});return run}
await appendLog({event:'session-start',build:BUILD,pid:process.pid,sessionId,root:ROOT,node:process.version,platform:process.platform,arch:process.arch});
const crashLog=async(kind,e,extra={})=>{errorCount++;const x={event:kind,level:'error',pid:process.pid,sessionId,error:String(e?.stack||e),...extra};try{await appendLog(x)}catch{};console.error(kind,e)};
process.on('unhandledRejection',e=>crashLog('server-unhandled-rejection',e));process.on('uncaughtException',e=>crashLog('server-uncaught-exception',e));
const heartbeat=setInterval(()=>{const m=process.memoryUsage(),r=process.resourceUsage();appendLog({event:'server-heartbeat',pid:process.pid,uptime:+process.uptime().toFixed(1),requests:requestCount,errors:errorCount,memory:{rss:m.rss,heapUsed:m.heapUsed,heapTotal:m.heapTotal,external:m.external,arrayBuffers:m.arrayBuffers},cpu:{user:r.userCPUTime,system:r.systemCPUTime},handles:process._getActiveHandles?.().length})},5000);heartbeat.unref?.();

const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.wasm':'application/wasm','.wad':'application/octet-stream','.pk3':'application/octet-stream','.zip':'application/zip','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.obj':'text/plain; charset=utf-8','.osu':'text/plain; charset=utf-8','.gz':'application/gzip','.bin':'application/octet-stream'};
const headers={'cache-control':'no-store, no-transform','x-flybox-build':BUILD,'x-flybox-session':sessionId};
async function body(req,max=32_000_000){let s='';req.setEncoding('utf8');for await(const c of req){s+=c;if(s.length>max)throw new Error('payload too large')}return s}
// «Муха тебя обыграет» лежит рядом с brain/ (папка web/ проекта) и раздаётся с /muha/.
const WEB_ROOT=path.resolve(ROOT,'../web');
function safePath(url){try{let pathname=decodeURIComponent(new URL(url,'http://x').pathname),base=ROOT;if(pathname.startsWith('/muha/')){base=WEB_ROOT;pathname=pathname.slice(5)}if(pathname==='/')pathname='/index.html';const p=path.normalize(path.join(base,pathname));return p.startsWith(base)?p:null}catch{return null}}
function sanitizeFlyBrainState(value){const x=value&&typeof value==='object'?structuredClone(value):blank();x.modes=x.modes&&typeof x.modes==='object'?x.modes:{};delete x.modes.hexgl;return x}
async function readState(){try{const x=JSON.parse(await fsp.readFile(STATE,'utf8'));return x&&Number(x.version)===44&&x.engine==='flybrain-dqn-local/1'&&x.modes?sanitizeFlyBrainState(x):blank()}catch(e){if(e?.code!=='ENOENT')await crashLog('state-read-error',e);return blank()}}
function saveState(next){const run=writeLock.then(async()=>{const tmp=STATE+'.tmp',clean=sanitizeFlyBrainState(next),x={...clean,version:44,build:BUILD,engine:'flybrain-dqn-local/1',updatedAt:new Date().toISOString()},raw=JSON.stringify(x,null,2)+'\n';await fsp.writeFile(tmp,raw);await fsp.rename(tmp,STATE);await appendLog({event:'server-state-written',bytes:Buffer.byteLength(raw),revision:stateRevision(x),modes:Object.keys(x.modes||{}).length});return x});writeLock=run.catch(()=>{});return run}
async function filterNdjsonFile(file,keep){await logLock;let raw='';try{raw=await fsp.readFile(file,'utf8')}catch{return {before:0,after:0,removed:0}}const rows=[];for(const line of raw.split(/\n/)){if(!line.trim())continue;try{rows.push(JSON.parse(line))}catch{}}const kept=rows.filter(keep);await fsp.writeFile(file,kept.map(x=>JSON.stringify(x)).join('\n')+(kept.length?'\n':''));return {before:rows.length,after:kept.length,removed:rows.length-kept.length}}
async function readLog(limit=200,mode='',errors=false,decision=''){limit=Math.max(1,Math.min(2000,Number(limit)||200));let txt='';try{const st=await fsp.stat(SESSION),start=Math.max(0,st.size-12_000_000),fh=await fsp.open(SESSION,'r'),b=Buffer.alloc(st.size-start);await fh.read(b,0,b.length,start);await fh.close();txt=b.toString('utf8')}catch{return []}const out=[];for(const line of txt.trim().split(/\n/).reverse()){if(!line)continue;try{const e=JSON.parse(line);if(mode&&e.mode&&e.mode!==mode)continue;if(errors&&!/error|offline|abort|missing|failed|warning|crash|rejected/i.test(String(e.event)))continue;if(decision&&e.id!==decision)continue;out.push(e);if(out.length>=limit)break}catch{}}return out.reverse()}
function traceSummary(events){const req=['observe','brain-score','choose','act','game-adapter-act-return','game-adapter-evaluate-return','outcome','learn','save'],coreOrder=['observe','brain-score','choose','game-adapter-act-return','act','game-adapter-evaluate-return','outcome','learn','save','decision-complete'],now=Date.now(),by=new Map();for(let pos=0;pos<events.length;pos++){const e=events[pos];if(!e?.id)continue;let x=by.get(e.id);if(!x){x={id:e.id,mode:e.mode||'',first:e.ts,last:e.ts,stages:new Set(),positions:{},complete:false,aborted:false,error:''};by.set(e.id,x)}x.last=e.ts||x.last;x.stages.add(e.event);if(x.positions[e.event]===undefined)x.positions[e.event]=pos;if(e.event==='learn-skipped'){x.stages.add('learn');if(x.positions.learn===undefined)x.positions.learn=pos;}if(e.event==='decision-complete')x.complete=true;if(e.event==='decision-abort'){x.aborted=true;x.error=e.error||e.reason||''}}const broken=[];let complete=0,aborted=0;for(const x of by.values()){const missing=req.filter(k=>!x.stages.has(k)),age=now-(Date.parse(x.last)||now),started=x.stages.has('decision-start');let last=-1,orderError='';for(const k of coreOrder){if(x.positions[k]===undefined)continue;if(x.positions[k]<last){orderError=`${k} arrived out of core order`;break}last=x.positions[k]}if(x.complete&&!missing.length&&!orderError)complete++;if(x.aborted)aborted++;if(x.aborted||(x.complete&&(missing.length||orderError)&&age>5000)||(started&&!x.complete&&age>8000))broken.push({id:x.id,mode:x.mode,missing,orderError,aborted:x.aborted,error:x.error,ageMs:age,stages:Array.from(x.stages)})}return {required:req,decisions:Array.from(by.values()).filter(x=>x.stages.has('decision-start')).length,complete,aborted,incomplete:broken.length,broken:broken.slice(-24)}}
async function readAllLog(){let txt='';try{txt=await fsp.readFile(SESSION,'utf8')}catch{return []}const out=[];for(const line of txt.split(/\n/)){if(!line)continue;try{out.push(JSON.parse(line))}catch{out.push({event:'malformed-log-line',level:'error',raw:line.slice(0,2000)})}}return out.slice(-50000)}
async function neonLiveStatus(){
 let txt='';try{txt=await fsp.readFile(NEON_LIVE,'utf8')}catch{}
 const unique=new Map();for(const line of txt.trim().split(/\n/)){if(!line)continue;try{const e=JSON.parse(line),key=`${e.serverSession||'legacy-server'}:${e.clientSession||'legacy'}:${e.pageId||''}:${e.episode||0}:${e.policyVersion||0}:${e.evaluationMode||'auto'}`;unique.set(key,e)}catch{}}
 const episodes=[...unique.values()].sort((a,b)=>String(a.ts||'').localeCompare(String(b.ts||''))).slice(-5000),latestVersion=episodes.reduce((m,e)=>Math.max(m,Number(e.policyVersion)||0),0),current=latestVersion?episodes.filter(e=>Number(e.policyVersion)===latestVersion):episodes,learning=current.filter(e=>!e.evaluationMode||e.evaluationMode==='auto'),frozen=current.filter(e=>e.evaluationMode==='zero'||e.evaluationMode==='learned');
 const avg=(arr,key)=>arr.length?+(arr.reduce((sum,x)=>sum+(Number(x[key])||0),0)/arr.length).toFixed(2):0,median=(arr,key)=>{if(!arr.length)return 0;const a=arr.map(x=>Number(x[key])||0).sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:+((a[i-1]+a[i])/2).toFixed(2)},sources={};for(const e of learning)for(const [k,v] of Object.entries(e.policySources||{}))sources[k]=(sources[k]||0)+(Number(v)||0);
 return {type:'live-browser-evidence',games:learning.length,totalRealCurrent:current.length,frozenEvaluationGames:frozen.length,totalStored:episodes.length,policyVersion:latestVersion||null,evidenceReady:learning.length>=50,requiredGames:50,meanScore:avg(learning,'score'),medianScore:median(learning,'score'),bestScore:learning.length?Math.max(...learning.map(x=>Number(x.score)||0)):0,meanLines:avg(learning,'lines'),meanTurns:avg(learning,'turns'),invalidMoves:learning.reduce((a,x)=>a+(Number(x.invalidMoves)||0),0),scoringMoves:learning.reduce((a,x)=>a+(Number(x.scoringMoves)||0),0),policySources:sources,recent:current.slice(-12).reverse(),note:learning.length>=50?'Есть минимальный объём AUTO learning-партий; вывод об улучшении всё равно делает только frozen Evaluation Arena.':'Недостаточно AUTO learning-партий для вывода об обучении. Frozen evaluation не увеличивает этот счётчик.'};
}
function stateRevision(s){let n=0;for(const m of Object.values(s?.modes||{}))n+=Number(m?.revision)||0;return n}
async function fileInfo(p){try{const s=await fsp.stat(p);return {exists:true,bytes:s.size,mtime:s.mtime.toISOString()}}catch{return {exists:false,bytes:0}}}
const CANONICAL_MODES=['rhythm','surf','doom','classicube','rubik','trade','hexapod','odor','follow','sensorium','conditioning','competition','brain','neon-lines'];
const PROJECTS_FILE=path.join(DATA,'projects.json');
const PROJECT_EVENTS=path.join(LOGS,'project-events.ndjson');
const REPORTS=path.join(ROOT,'reports');
const TASKS_FILE=path.join(DATA,'tasks.json');
const LAVA_QUEUE_FILE=path.join(DATA,'lava-queue.json');
async function readJsonStore(file,fallback){try{return JSON.parse(await fsp.readFile(file,'utf8'))}catch{return structuredClone(fallback)}}
async function saveJsonStore(file,value){await fsp.writeFile(file,JSON.stringify(value,null,2)+'\n');return value}
async function appendJevDecision(kind,input,decision,evidence={}){const row={id:crypto.randomUUID(),at:new Date().toISOString(),kind,provider:decision?.provider||'unknown',model:decision?.model||null,input,decision,evidence};await fsp.appendFile(JEV_LEDGER,JSON.stringify(row)+'\n',{mode:0o600});await appendLog({event:'jev-decision-ledger',decisionId:row.id,kind,provider:row.provider,model:row.model});return row}
async function appendJevOutcome(task,outcome,evidence={}){if(!task?.decisionId)return null;const row={id:crypto.randomUUID(),at:new Date().toISOString(),kind:'decision-outcome',provider:task.provider||'unknown',model:task.model||null,parentDecisionId:task.decisionId,taskId:task.id,outcome,evidence};await fsp.appendFile(JEV_LEDGER,JSON.stringify(row)+'\n',{mode:0o600});await appendLog({event:'jev-decision-outcome',decisionId:task.decisionId,outcome,taskId:task.id,provider:task.provider||'unknown'});return row}
async function readJevDecisions(limit=30){let txt='';try{txt=await fsp.readFile(JEV_LEDGER,'utf8')}catch{}const rows=[];for(const line of txt.trim().split(/\n/).reverse()){if(!line)continue;try{rows.push(JSON.parse(line));if(rows.length>=Math.max(1,Math.min(5000,Number(limit)||30)))break}catch{}}return rows}
function routeAgreement(a={},b={}){return ['project','action','executor'].every(k=>String(a[k]||'')===String(b[k]||''))}
const capabilityCache=new Map();
async function capabilityTruthForExecutor(executor){const target={coding_agent:'coding_agent',lava:'lava',flybox:'flybox'}[String(executor||'')];if(!target)return null;const prev=capabilityCache.get(target);if(prev&&Date.now()-prev.at<30000)return prev.value;try{const value=await corePlatform.capabilities(target);capabilityCache.set(target,{at:Date.now(),value});return value}catch(e){return {ok:false,target,error:String(e?.message||e)}}}
async function decisionFabricMetrics(){const rows=await readJevDecisions(5000),routes=rows.filter(x=>x.kind==='project-route'),outcomes=rows.filter(x=>x.kind==='decision-outcome'),latestOutcome=new Map();for(const o of outcomes)if(o.parentDecisionId&&!latestOutcome.has(o.parentDecisionId))latestOutcome.set(o.parentDecisionId,o);const groups={};for(const r of routes){const key=r.provider||'unknown',g=groups[key]??={decisions:0,abstains:0,confidenceSum:0,confidenceN:0,latencySum:0,latencyN:0,agreementN:0,agreementYes:0,resolved:0,verified:0,failed:0};g.decisions++;if(r.decision?.abstain)g.abstains++;const c=Number(r.decision?.confidence);if(Number.isFinite(c)){g.confidenceSum+=c;g.confidenceN++}const l=Number(r.evidence?.latencyMs);if(Number.isFinite(l)){g.latencySum+=l;g.latencyN++}if(typeof r.evidence?.baselineAgreement==='boolean'){g.agreementN++;if(r.evidence.baselineAgreement)g.agreementYes++}const o=latestOutcome.get(r.id);if(o){g.resolved++;if(o.outcome==='verified-success')g.verified++;if(o.outcome==='failed')g.failed++}}const byProvider={};for(const [k,g] of Object.entries(groups)){byProvider[k]={decisions:g.decisions,abstainRate:g.decisions?g.abstains/g.decisions:null,meanConfidence:g.confidenceN?g.confidenceSum/g.confidenceN:null,meanLatencyMs:g.latencyN?Math.round(g.latencySum/g.latencyN):null,baselineAgreement:g.agreementN?g.agreementYes/g.agreementN:null,resolved:g.resolved,verifiedSuccess:g.verified,failed:g.failed,downstreamSuccess:(g.verified+g.failed)?g.verified/(g.verified+g.failed):null}}const total=routes.length,abstains=routes.filter(r=>r.decision?.abstain).length,agree=routes.filter(r=>typeof r.evidence?.baselineAgreement==='boolean'),resolved=[...latestOutcome.values()];return {schema:'project-brain.decision-metrics/1',total,abstainRate:total?abstains/total:null,baselineAgreement:agree.length?agree.filter(r=>r.evidence.baselineAgreement).length/agree.length:null,resolved:resolved.length,verifiedSuccess:resolved.filter(x=>x.outcome==='verified-success').length,failed:resolved.filter(x=>x.outcome==='failed').length,byProvider,note:'Downstream success counts only explicitly verified success versus recorded failure. Manual close without verification is not counted as success.'}}
async function readTasks(){return readJsonStore(TASKS_FILE,{version:1,tasks:[]})}
async function saveTasks(x){return saveJsonStore(TASKS_FILE,x)}
async function readLavaQueue(){return readJsonStore(LAVA_QUEUE_FILE,{version:1,items:[]})}
async function saveLavaQueue(x){return saveJsonStore(LAVA_QUEUE_FILE,x)}
function taskFingerprint(t={}){const text=String(t.text||'').normalize('NFKC').toLocaleLowerCase('ru').replace(/[^\p{L}\p{N}+#._-]+/gu,' ').replace(/\s+/g,' ').trim();return `${String(t.project||'')}|${text}`}
function stableValue(v){if(Array.isArray(v))return v.map(stableValue);if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,stableValue(v[k])]));return v}
function actionFingerprint(x={}){const raw=JSON.stringify(stableValue({project:x.project||'',actionType:x.actionType||'',args:x.args||{}}));return crypto.createHash('sha256').update(raw).digest('hex')}
async function repairTaskDuplicates(){const db=await readTasks(),open=(db.tasks||[]).filter(t=>t.status==='open').sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||''))),seen=new Map(),dupes=new Map();for(const t of open){const fp=taskFingerprint(t);if(!fp)continue;if(!seen.has(fp)){seen.set(fp,t);continue}const primary=seen.get(fp);t.status='duplicate';t.duplicateOf=primary.id;t.updatedAt=new Date().toISOString();dupes.set(t.id,primary.id)}if(!dupes.size)return {changed:false,duplicates:0,lavaSuperseded:0};await saveTasks(db);const q=await readLavaQueue();let lavaSuperseded=0;for(const it of q.items||[]){if(!dupes.has(it.taskId)||!['pending-approval','proposed','approved','running','copied','completed'].includes(it.status))continue;it.status='superseded';it.supersededByTaskId=dupes.get(it.taskId);it.updatedAt=new Date().toISOString();lavaSuperseded++}if(lavaSuperseded)await saveLavaQueue(q);await appendLog({event:'brain-task-dedupe-repair',duplicates:dupes.size,lavaSuperseded});return {changed:true,duplicates:dupes.size,lavaSuperseded}}
function priorityBucket(priority,action=''){const p=Number(priority)||0;if(action==='defer'||p<=3)return 'PARKED';if(p>=8)return 'NOW';if(p>=5)return 'NEXT';return 'LATER'}
function executorLabel(x){return ({coding_agent:'Coding Agent',research_agent:'Research Agent',flybox:'FlyBox',lava:'Lava Desktop',human:'Human',none:'None'})[x]||x}
function lavaBrief(task,project){return [
 `Задача из Project Brain: ${task.text}`,
 `Проект: ${project?.name||task.project}`,
 `Приоритет: ${task.priority}/10`,
 `Действие: ${task.action}`,
 'Выполни работу через доступные приложения/API. Перед любым внешним изменением, отправкой, удалением, покупкой или публикацией покажи конкретное действие человеку для подтверждения.',
 `После выполнения верни короткий результат и что изменилось.`
].join('\n')}

async function readProjects(){try{return JSON.parse(await fsp.readFile(PROJECTS_FILE,'utf8'))}catch{return {version:1,projects:[]}}}
async function saveProjects(x){await fsp.writeFile(PROJECTS_FILE,JSON.stringify(x,null,2)+'\n');return x}

async function readProjectEvents(projectId,limit=40){
 let txt='';try{txt=await fsp.readFile(PROJECT_EVENTS,'utf8')}catch{return []}
 const out=[];for(const line of txt.trim().split(/\n/).reverse()){if(!line)continue;try{const e=JSON.parse(line);if(e.project!==projectId)continue;out.push(e);if(out.length>=limit)break}catch{}}
 return out;
}
function baseUrl(url=''){return String(url||'').replace(/\/+$/,'')+'/' }
async function fetchJsonFast(url,timeout=900){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),timeout);try{const r=await fetch(url,{cache:'no-store',signal:ctrl.signal});if(!r.ok)throw new Error(`HTTP ${r.status}`);return await r.json()}finally{clearTimeout(timer)}
}
async function fetchProjectRuntime(project){
 const out={online:false,health:null,history:[],error:''};if(!project?.url)return out;
 const root=baseUrl(project.url);
 try{out.health=await fetchJsonFast(root+(project.id==='gateway'?'health':'api/health'),850);out.online=true}catch(e){out.error=String(e?.message||e);return out}
 if(project.id==='foto3d'){
  try{const h=await fetchJsonFast(root+'api/history?limit=16',1200);out.history=(h.jobs||[]).map(j=>({...j,files:(j.files||[]).map(f=>({...f,absoluteUrl:new URL(f.url,root).href}))}))}catch(e){out.historyError=String(e?.message||e)}
 }
 return out;
}
async function buildProjectDetail(id){
 const projects=await readProjects(),project=(projects.projects||[]).find(x=>x.id===id);if(!project)throw new Error('project not found');
 const tasksDb=await readTasks(),tasks=(tasksDb.tasks||[]).filter(x=>x.project===id).sort((a,b)=>(Number(b.priority)||0)-(Number(a.priority)||0)||String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
 const events=await readProjectEvents(id,50),runtime=await fetchProjectRuntime(project),open=tasks.filter(x=>x.status!=='done');
 const history=runtime.history||[],latestRun=history[0]||null,artifactCount=history.reduce((n,j)=>n+(j.files||[]).filter(f=>/\.(glb|stl|obj|png|jpg|jpeg)$/i.test(f.name||'')).length,0);
 return {project,tasks,openTasks:open,events,runtime,stats:{openTasks:open.length,doneTasks:tasks.filter(x=>x.status==='done').length,eventCount:events.length,artifactCount,lastEvent:events[0]?.ts||project.lastEvent||'',lastSummary:events[0]?.summary||project.lastSummary||'',online:runtime.online},latestRun};
}
function localProjectNextAction(detail){
 const p=detail.project,open=detail.openTasks||[],now=open.find(t=>t.bucket==='NOW')||open[0],latest=detail.latestRun,lastEvent=detail.events?.[0];let nextStep='run_test',target=now?.text||'',reason='Нужна свежая проверка состояния проекта',priority=6;
 if(now){nextStep='finish_open_task';target=now.text;priority=Math.max(5,Number(now.priority)||6);reason='Есть открытая задача с наивысшим приоритетом'}
 if(p.status==='blocked'||lastEvent?.status==='blocked'||latest?.status==='error'){nextStep='fix_blocker';target=latest?.error||lastEvent?.summary||target;priority=9;reason='Последний подтверждённый результат заблокирован или завершился ошибкой'}
 else if(p.id==='foto3d'&&!latest){nextStep='run_generation';target='Сделать первую реальную генерацию photo → GLB/STL';priority=8;reason='Нет ни одной сохранённой генерации для оценки качества'}
 else if(p.id==='foto3d'&&latest?.status==='done'&&!now){nextStep='inspect_latest_result';target=latest.object_name||latest.input_name||'последняя генерация';priority=7;reason='Последняя генерация готова — сначала проверить качество результата'}
 return {provider:'local-fallback',nextStep,target,priority,humanReview:false,reason};
}
async function projectNextAction(id){
 const detail=await buildProjectDetail(id),fallback=localProjectNextAction(detail);if(!jevProvider.canCall())return {...fallback,providerStatus:jevStatus().status};
 const compact={project:{id:detail.project.id,name:detail.project.name,status:detail.project.status,description:detail.project.description},openTasks:detail.openTasks.slice(0,8).map(t=>({text:t.text,priority:t.priority,action:t.action,bucket:t.bucket})),recentEvents:detail.events.slice(0,8).map(e=>({type:e.type,status:e.status,summary:e.summary,metrics:e.metrics})),latestRun:detail.latestRun?{status:detail.latestRun.status,input:detail.latestRun.input_name,object:detail.latestRun.object_name,error:detail.latestRun.error,metrics:detail.latestRun.metrics,files:(detail.latestRun.files||[]).map(f=>f.name)}:null,runtimeOnline:detail.runtime.online};
 const payload={state:compact,questions:{nextStep:{type:'choice',instructions:'Choose the single best immediate project-level next step. Prefer fixing verified blockers before adding features.',criteria:{fix_blocker:'Repair the latest verified blocker/error.',finish_open_task:'Finish the highest-value existing open task.',run_generation:'Run a real Foto3D generation to create evidence.',inspect_latest_result:'Inspect the latest generated artifact before changing code.',run_test:'Run a focused test or benchmark to obtain evidence.',improve_showcase:'Polish an already working result for portfolio/demo value.',wait:'No useful action is justified right now.'}},priority:{type:'score',instructions:'Priority of that immediate next step from 1 low to 10 critical.',criteria:['1','2','3','4','5','6','7','8','9','10']},humanReview:{type:'noul',instructions:'Should a human explicitly review before this immediate next step is executed?'}}};
 try{const result=await jevProvider.request(payload,6500),a=result.data.answers||{},step=a.nextStep?.choice||fallback.nextStep,priority=Math.min(10,Math.max(1,(Number(a.priority?.score)||5))),target=step==='finish_open_task'?(detail.openTasks.find(t=>t.bucket==='NOW')||detail.openTasks[0])?.text||fallback.target:step==='fix_blocker'?(detail.latestRun?.error||detail.events?.[0]?.summary||fallback.target):step==='inspect_latest_result'?(detail.latestRun?.object_name||detail.latestRun?.input_name||fallback.target):fallback.target;return {provider:'jev',providerKind:result.providerKind,model:result.model,nextStep:step,target,priority,humanReview:answerProbability(a.humanReview)>=.55,latencyMs:result.latencyMs,requestId:result.requestId,reason:'Jev оценил задачи, последние события и фактический runtime проекта'}}catch(e){return {...fallback,providerStatus:jevStatus().status,error:String(e?.message||e)}}
}
function modeHealth(v={}){
 const out=Number(v.outcomes)||0, success=Number(v.successes)||0, perf=Number(v.performanceEma)||0, reward=Number(v.rewardEma)||0;
 const rate=out?success/out:0;
 if(out>=20&&success===0&&perf<=.02)return {state:'broken',label:'СЛОМАНО',reason:'есть исходы, но нет ни одного успеха'};
 if(out>=20&&perf<=.03&&reward<-.5)return {state:'broken',label:'СЛОМАНО',reason:'нулевое качество и сильный отрицательный reward'};
 if(out>=40&&rate>=.85&&perf>=.80)return {state:'mastered',label:'ОСВОЕНО',reason:'стабильно высокий успех и качество'};
 if(out>=20&&perf>=.55)return {state:'learning',label:'УЧИТСЯ',reason:'есть измеримый прогресс'};
 if(out<8)return {state:'insufficient',label:'МАЛО ДАННЫХ',reason:'нужно больше подтверждённых исходов'};
 return {state:'weak',label:'СЛАБО',reason:'данных достаточно, но качество низкое'};
}
function projectFallback(item={},projects=[]){
 const text=String(item.text||item.summary||'').toLowerCase();let project='project-brain';
 if(/neon.?lines|неон.?лини|линии|лине[йи]с|линес/i.test(text))project='neon-lines';else if(/3d|glb|mesh|texture|фото/.test(text))project='foto3d';else if(/муха|flybox|game|игр|minecraft|doom|гонк|тетрис/.test(text))project='flybox';else if(/gateway|ollama|mlx|proxy|inference|шлюз|локальн.*модел/.test(text))project='gateway';else if(/тест|regress|qa|quality|качеств.*модел/.test(text))project='qa-observatory';else if(/ассет|asset|каталог.*модел|текстур/.test(text))project='asset-library';else if(/памят|knowledge|база знан/.test(text))project='knowledge-vault';
 let action='build';if(/ошиб|bug|слом|не работ|fail|broken|crash/.test(text))action='fix';else if(/исслед|понять|сравн|research/.test(text))action='research';else if(/тест|проверк/.test(text))action='test';else if(/док|readme|отч[её]т|лог/.test(text))action='document';else if(/потом|отлож|не сейчас/.test(text))action='defer';
 let executor=action==='research'?'research_agent':action==='document'?'human':'coding_agent';
 if(/gmail|почт|email|calendar|календар|slack|notion|salesforce|crm|браузер|отправ|назнач|запланир/.test(text))executor='lava';
 if((project==='flybox'||project==='neon-lines')&&/игра|game|тестир|сыграй|запусти|ход|науч|очки/.test(text))executor='flybox';
 const priority=/сроч|block|слом|не работ|critical/.test(text)?9:(action==='defer'?3:6),risk=/удал|send|отправ|плат|publish|публи/.test(text)?8:4;
 const confidence=Math.max(.35,Math.min(.82,(/ошиб|bug|слом|не работ|test|тест|gateway|ollama|mlx|flybox|муха|neon|неон|3d|glb|email|почт|calendar|календар/i.test(text)?0.72:0.5)));const abstain=text.trim().length<6;return {provider:'local-fallback',project,action:abstain?'research':action,priority,humanReview:abstain||executor==='lava'||risk>=7,executor:abstain?'none':executor,risk,safeToAutoRun:!abstain&&executor!=='lava'&&risk<7,confidence,abstain,reasons:[abstain?'недостаточно данных для безопасного выбора':'детерминированный локальный роутер'],constraints:risk>=7?['human-review-required']:[]};
}
async function routeProjectItem(item){
 const registry=await readProjects(),choices={};for(const p of registry.projects||[])choices[p.id]=p.description||p.name;
 const baseline=projectFallback(item,registry.projects||[]),started=Date.now();
 const commit=async(decision,extra={})=>{const cap=await capabilityTruthForExecutor(decision.executor);if(cap?.policy?.passed===false){decision={...decision,humanReview:true,safeToAutoRun:false,constraints:[...new Set([...(decision.constraints||[]),'capatrail-policy-review'])]}}const evidence={baseline:{project:baseline.project,action:baseline.action,executor:baseline.executor,priority:baseline.priority,risk:baseline.risk},baselineAgreement:routeAgreement(decision,baseline),latencyMs:Date.now()-started,capabilityTruth:cap?{target:cap.target,summary:cap.manifest?.summary||null,policy:cap.policy||null}:null,...extra};const row=await appendJevDecision('project-route',item,decision,evidence);return {...decision,decisionId:row.id,decisionAt:row.at,latencyMs:evidence.latencyMs,baselineAgreement:evidence.baselineAgreement,capabilityTruth:evidence.capabilityTruth}};
 if(!jevProvider.canCall())return commit(baseline,{jevStatus:jevStatus(),reason:'jev-unavailable'});
 const lavaState=lavaBridge?.config?.()||{configured:false,status:'not-configured'};
 const skills=publicSkillRegistry({lava:lavaState.online?'automatic-bridge':lavaState.configured?'configured-unverified':'manual-bridge'}).skills;
 const capRows=await Promise.all(['coding_agent','lava','flybox'].map(async executor=>[executor,await capabilityTruthForExecutor(executor)]));
 const capabilityTruth=Object.fromEntries(capRows.map(([executor,x])=>[executor,x?{observed:x.manifest?.capabilities||{},summary:x.manifest?.summary||{},policyPassed:x.policy?.passed!==false,violations:x.policy?.violations||[]}:null]));
 const payload={state:{item,projects:registry.projects||[],skillRegistry:skills.map(s=>({id:s.id,input:s.input,permissions:s.permissions,requiresConfirmation:s.requiresConfirmation,evidence:s.evidence,health:s.health})),capabilityTruth},questions:{
  project:{type:'choice',instructions:'Choose the best project for this work item.',criteria:choices},
  action:{type:'choice',instructions:'Choose the immediate next action.',criteria:{fix:'repair broken behavior',build:'implement a clear feature',research:'investigate before implementation',test:'run a focused test',document:'improve report/docs/demo',defer:'valid but not now'}},
  executor:{type:'choice',instructions:'Choose the best executor for the immediate next step. Respect the supplied skill registry health and permissions.',criteria:{coding_agent:'repo/code/test work',research_agent:'research and comparison',flybox:'run or learn inside FlyBox/game environments',lava:'actions across normal desktop/business apps or APIs',human:'manual judgement/approval',none:'do not execute now'}},
  priority:{type:'score',instructions:'Priority from 1 low to 10 critical.',criteria:['1','2','3','4','5','6','7','8','9','10']},
  risk:{type:'score',instructions:'Operational risk from 1 low to 10 high. External side effects, money, sending, deleting or publishing are high risk.',criteria:['1','2','3','4','5','6','7','8','9','10']},
  humanReview:{type:'noul',instructions:'Should a human review before execution?'},
  safeToAutoRun:{type:'noul',instructions:'Is the immediate next step safe to execute automatically without an external irreversible side effect?'},
  confidence:{type:'score',instructions:'Confidence that this project/action/executor route is correct, from 1 very uncertain to 10 very confident.',criteria:['1','2','3','4','5','6','7','8','9','10']},
  abstain:{type:'noul',instructions:'Should Jev abstain from automatic routing because the request is too ambiguous or missing critical information?'}
 }};
 try{
  const result=await jevProvider.request(payload,6500),a=result.data.answers||{},priority=Math.min(10,Math.max(1,(Number(a.priority?.score)||5))),risk=Math.min(10,Math.max(1,(Number(a.risk?.score)||3)));
  const abstain=answerProbability(a.abstain)>=.65,confidence=Math.max(0,Math.min(1,(Number(a.confidence?.score)||5)/10));let executor=abstain?'none':(a.executor?.choice||'human');const contract=skill(executor);const safeProb=answerProbability(a.safeToAutoRun),reviewProb=answerProbability(a.humanReview);if(contract.health==='handoff-only'&&safeProb>=.75)executor='coding_agent';const decision={provider:'jev',providerKind:result.providerKind,model:result.model,project:a.project?.choice||'project-brain',action:abstain?'research':(a.action?.choice||'research'),executor,priority,risk,humanReview:abstain||contract.requiresConfirmation||reviewProb>=.55,safeToAutoRun:!abstain&&!contract.requiresConfirmation&&safeProb>=.75,confidence,abstain,reasons:[abstain?'Jev abstained because the route was not sufficiently certain':'Jev typed route'],constraints:[...(abstain||risk>=7?['human-review-required']:[]),...(contract.health==='handoff-only'?['executor-handoff-only']:[])],probabilities:{humanReview:reviewProb,safeToAutoRun:safeProb,abstain:answerProbability(a.abstain)}};return commit(decision,{httpStatus:result.httpStatus,providerKind:result.providerKind,requestId:result.requestId,providerLatencyMs:result.latencyMs});
 }catch(e){return commit({...baseline,error:String(e?.message||e)},{jevStatus:jevStatus(),fallback:true})}
}
function taskEvidence(decision={}){if(decision.executor==='coding_agent')return ['commit-or-diff','test-output'];if(decision.executor==='flybox')return ['game-metric','adapter-return'];if(decision.executor==='lava')return ['structured-result','human-or-tool-verification'];if(decision.action==='research')return ['sources-or-artifact'];return ['result-summary']}
async function createBrainTask(input={}){
 const text=String(input.text||'').trim();if(!text)throw new Error('empty task');
 const decision=await routeProjectItem({text,source:input.source||'inbox'}),registry=await readProjects(),project=registry.projects?.find(x=>x.id===decision.project),contract=skill(decision.executor);
 const task={id:crypto.randomUUID(),createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),text,project:decision.project,action:decision.action,executor:decision.executor||'human',priority:decision.priority||5,risk:decision.risk||4,humanReview:!!decision.humanReview,safeToAutoRun:!!decision.safeToAutoRun,provider:decision.provider,model:decision.model||null,decisionId:decision.decisionId||null,decisionLatencyMs:Number(decision.latencyMs)||0,baselineAgreement:typeof decision.baselineAgreement==='boolean'?decision.baselineAgreement:null,confidence:Number(decision.confidence??0),abstain:!!decision.abstain,reasons:Array.isArray(decision.reasons)?decision.reasons:[],constraints:Array.isArray(decision.constraints)?decision.constraints:[],bucket:priorityBucket(decision.priority,decision.action),status:'open',decisionError:decision.error||'',expectedEvidence:contract?.evidence||taskEvidence(decision),verification:'unverified'};
 const db=await readTasks(),fp=taskFingerprint(task);const duplicate=db.tasks.find(t=>t.status==='open'&&taskFingerprint(t)===fp);if(duplicate){await appendLog({event:'brain-task-duplicate',taskId:duplicate.id,fingerprint:fp,decisionId:task.decisionId});await appendJevOutcome(task,'deduplicated',{duplicateOf:duplicate.id});return {task:duplicate,lavaItem:null,decision,duplicate:true}}db.tasks.unshift(task);db.tasks=db.tasks.slice(0,500);await saveTasks(db);
 try{const core=await corePlatform.syncTask(task);task.coreRunId=core.run?.id||('brain-'+task.id);await saveTasks(db)}catch(e){await appendLog({event:'core-platform-sync-failed',level:'error',taskId:task.id,error:String(e?.message||e)})}
 let lavaItem=null;if(task.executor==='lava'){
  const envelope={schemaVersion:'project-brain.action-envelope/2',taskId:task.id,project:task.project,actionType:task.action,args:{text:task.text},risk:task.risk,requiresConfirmation:true,expectedResult:task.expectedEvidence,timeoutMs:120000};const fingerprint=actionFingerprint(envelope);const q=await readLavaQueue(),existing=(q.items||[]).find(x=>x.fingerprint===fingerprint&&!['verified','failed','superseded'].includes(x.status));
  if(existing)lavaItem=existing;else{lavaItem={id:crypto.randomUUID(),...envelope,fingerprint,createdAt:task.createdAt,updatedAt:task.createdAt,status:'proposed',project:task.project,brief:lavaBrief(task,project),verification:'unverified',history:[{at:task.createdAt,status:'proposed',source:'brain'}]};q.items.unshift(lavaItem);q.items=q.items.slice(0,200);await saveLavaQueue(q)}
 }
 await appendLog({event:'brain-task-created',taskId:task.id,decisionId:task.decisionId,project:task.project,action:task.action,executor:task.executor,priority:task.priority,risk:task.risk,provider:task.provider,lavaQueued:!!lavaItem});
 return {task,lavaItem,decision};
}
const workflowLab=createWorkflowLab({root:ROOT,data:DATA,readTasks,saveTasks,appendLog});
const modelBroker=createModelBroker({data:DATA,gatewayRoot:path.resolve(ROOT,'../gateway')});
const knowledgeVault=createKnowledgeVault({data:DATA});
const corePlatform=createCoreAgentPlatform();
try{const existingTasks=await readTasks(),migration=await corePlatform.migrateTasks(existingTasks.tasks||[]);await appendLog({event:'core-platform-startup',seen:migration.seen,created:migration.created,agoRuns:migration.status?.ago?.runs||0,eieVerdicts:migration.status?.eie?.verdicts||0})}catch(e){await appendLog({event:'core-platform-startup-failed',level:'error',error:String(e?.message||e)})}
const lavaBridge=createLavaBridge();
const githubEvidence=createGitHubEvidence();
const evaluationArena=createEvaluationArena({liveFile:NEON_LIVE});
const qaObservatory=createQaObservatory({
 data:DATA,
 getJevMetrics:decisionFabricMetrics,
 getGateway:bridgeHealth,
 getBroker:async()=>{const h=await bridgeHealth();return modelBroker.status(h)},
 getLava:async()=>{const cfg=lavaBridge.config(),q=await readLavaQueue(),counts={};for(const it of q.items||[])counts[it.status]=(counts[it.status]||0)+1;return {...cfg,queue:counts,total:(q.items||[]).length}},
 getKnowledge:()=>knowledgeVault.status(20),
 getWorkflow:()=>workflowLab.status(),
 getSkills:()=>{const lc=lavaBridge.config();return publicSkillRegistry({lava:lc.online?'automatic-bridge':lc.configured?'configured-unverified':'manual-bridge'})},
 getNeon:neonLiveStatus,
 getEvaluation:()=>evaluationArena.status(),
 getGitHub:()=>({...githubEvidence.configured(),writeConfirmed:false,mode:'read-only-evidence-verifier'}),
 getCore:()=>corePlatform.status()
});
const skillTruth=createSkillTruth({readState,evaluationFile:SKILL_EVAL,neonArena:evaluationArena});
async function applyLavaDriverResult(it,result,source='lava-driver'){
 const now=new Date().toISOString();it.externalActionId=result.externalId||it.externalActionId||'';it.updatedAt=now;it.driverStatus=result.rawStatus||result.status||'';it.history=[...(Array.isArray(it.history)?it.history:[]).slice(-30),{at:now,status:result.status||it.status,source,externalActionId:it.externalActionId||''}];
 if(result.status==='running'){it.status='running';it.startedAt=it.startedAt||now;it.verification='unverified'}
 else if(result.status==='failed'){it.status='failed';it.finishedAt=now;it.result=String(result.result||'Lava driver reported failure').slice(0,4000);it.verification='failed';await setTaskStatus(it.taskId,'failed',{verification:'failed',source,evidence:{lavaId:it.id,externalActionId:it.externalActionId,result:it.result,driverEvidence:result.evidence||null}})}
 else if(result.status==='completed'&&!result.verified){it.status='completed';it.finishedAt=now;it.result=String(result.result||'Lava driver completed action; awaiting verification').slice(0,4000);it.verification='pending-verification'}
 else if(result.status==='verified'||result.verified){const factual=String(result.result||'').trim(),hasEvidence=result.evidence&&typeof result.evidence==='object'&&Object.keys(result.evidence).length>0;if(factual.length>=8&&hasEvidence){it.status='verified';it.finishedAt=it.finishedAt||now;it.verifiedAt=now;it.result=factual.slice(0,4000);it.verification='tool-verified';it.driverEvidence=result.evidence;await setTaskStatus(it.taskId,'done',{verification:'tool-verified',source,evidence:{lavaId:it.id,externalActionId:it.externalActionId,result:it.result,driverEvidence:result.evidence}})}else{it.status='completed';it.finishedAt=now;it.result=factual.slice(0,4000)||'Lava driver claims completion but returned no verifiable evidence';it.verification='pending-verification'}}
 return it;
}
async function readCodingEvidence(limit=100,taskId=''){let raw='';try{raw=await fsp.readFile(CODING_EVIDENCE,'utf8')}catch{}const out=[];for(const line of raw.trim().split(/\n/).reverse()){if(!line)continue;try{const row=JSON.parse(line);if(taskId&&row.taskId!==taskId)continue;out.push(row);if(out.length>=Math.max(1,Math.min(500,Number(limit)||100)))break}catch{}}return out}
async function setTaskStatus(id,status,meta={}){
 const db=await readTasks(),t=db.tasks.find(x=>x.id===id);if(!t)throw new Error('task not found');
 const previous=t.status;t.status=String(status||'open');t.updatedAt=new Date().toISOString();if(meta.verification)t.verification=String(meta.verification);if(meta.evidence)t.resultEvidence=meta.evidence;
 await saveTasks(db);await appendLog({event:'brain-task-status',taskId:id,status:t.status,previous,verification:t.verification});
 try{await corePlatform.taskEvent(t,'brain.task_status',{previous,status:t.status,verification:t.verification||'unverified',source:meta.source||'task-status',evidence:meta.evidence||null})}catch(e){await appendLog({event:'core-platform-event-failed',level:'warn',taskId:id,error:String(e?.message||e)})}
 if(previous!==t.status&&['done','failed'].includes(t.status)){
  const verified=['user-verified','tool-verified','qa-verified'].includes(String(t.verification||''));const outcome=t.status==='failed'?'failed':(verified?'verified-success':'closed-unverified');
  await appendJevOutcome(t,outcome,{verification:t.verification||'unverified',source:meta.source||'task-status',evidence:meta.evidence||null});
  if(['verified-success','failed'].includes(outcome)){
   await knowledgeVault.record(t,outcome,{source:meta.source||'task-status',resultEvidence:meta.evidence||t.resultEvidence||null,qaEvidence:t.qaEvidence||[]});
   try{const result=await corePlatform.recordOutcome(t,outcome,{source:meta.source||'task-status',resultEvidence:meta.evidence||t.resultEvidence||null,qaEvidence:t.qaEvidence||[]});await appendLog({event:'core-platform-outcome',taskId:id,outcome,verdict:result.verdict?.label||'abstain',confidence:result.verdict?.confidence||0})}catch(e){await appendLog({event:'core-platform-outcome-failed',level:'error',taskId:id,error:String(e?.message||e)})}
  }
 }
 return t
}
async function registerProject(input={}){const id=String(input.id||'').trim().toLowerCase().replace(/[^a-z0-9_-]+/g,'-');if(!id)throw new Error('project id required');const db=await readProjects(),item={id,name:String(input.name||id).trim(),kind:String(input.kind||'external'),status:String(input.status||'linked'),description:String(input.description||'').slice(0,1200),path:String(input.path||'').slice(0,3000),url:String(input.url||'').slice(0,1000),linkedAt:new Date().toISOString()};const i=(db.projects||[]).findIndex(x=>x.id===id);if(i>=0)db.projects[i]={...db.projects[i],...item};else(db.projects??=[]).push(item);await saveProjects(db);await appendLog({event:'project-registered',project:id,name:item.name,path:item.path});return item}
async function captureProjectCmd(cmd,args=[],timeout=180000){return await new Promise((resolve,reject)=>{const p=spawn(cmd,args,{stdio:['ignore','pipe','pipe']});let out='',err='';const t=setTimeout(()=>{try{p.kill('SIGKILL')}catch{};reject(new Error('timeout'))},timeout);p.stdout?.on('data',d=>out+=d);p.stderr?.on('data',d=>err+=d);p.on('error',e=>{clearTimeout(t);reject(e)});p.on('close',code=>{clearTimeout(t);code===0?resolve(out.trim()):reject(new Error(err.trim()||`exit ${code}`))})})}
async function linkProjectFolder(id){const db=await readProjects(),p=(db.projects||[]).find(x=>x.id===id);if(!p)throw new Error('project not found');if(process.platform!=='darwin')throw new Error('Finder folder picker is implemented for macOS');const prompt=id==='foto3d'?'Выбери папку foto3d-v2 (где START.command и app.py)':'Выбери папку проекта';const script=`POSIX path of (choose folder with prompt ${JSON.stringify(prompt)})`;const folder=path.resolve(await captureProjectCmd('osascript',['-e',script]));const st=await fsp.stat(folder);if(!st.isDirectory())throw new Error('not a folder');if(id==='foto3d'&&!fs.existsSync(path.join(folder,'START.command'))&&!fs.existsSync(path.join(folder,'app.py')))throw new Error('В выбранной папке не найден Foto3D v2 (START.command/app.py)');p.path=folder;p.status='linked';p.linkedAt=new Date().toISOString();if(id==='foto3d')p.url='http://127.0.0.1:4230/';await saveProjects(db);await appendLog({event:'project-linked',project:id,path:folder});return p}
async function launchProject(id){const db=await readProjects(),p=(db.projects||[]).find(x=>x.id===id);if(!p)throw new Error('project not found');if(p.url){try{const r=await fetch(p.url+'api/health',{signal:AbortSignal.timeout(700)});if(r.ok)return {...p,alreadyRunning:true}}catch{}}const folder=String(p.path||'');if(!folder)throw new Error('project folder not linked');const start=path.join(folder,'START.command'),sh=path.join(folder,'START.sh'),app=path.join(folder,'app.py');let cmd,args;if(fs.existsSync(start)){cmd='/bin/zsh';args=[start]}else if(fs.existsSync(sh)){cmd='/bin/sh';args=[sh]}else if(fs.existsSync(app)){cmd='python3';args=[app]}else throw new Error('No START.command / START.sh / app.py');const child=spawn(cmd,args,{cwd:folder,detached:true,stdio:'ignore'});child.unref();p.status='starting';p.lastEvent=new Date().toISOString();p.lastSummary='Запущен из Project Brain';await saveProjects(db);await appendLog({event:'project-launched',project:id,path:folder,pid:child.pid});return {...p,pid:child.pid}}

async function buildSummary(){
 const state=await readState(),projects=await readProjects(),tasks=await readTasks(),lava=await readLavaQueue(),modes={};
 for(const [id,v] of Object.entries(state.modes||{}))modes[id]={decisions:v.decisions||0,outcomes:v.outcomes||0,successes:v.successes||0,failures:v.failures||0,rewardEma:v.rewardEma||0,performanceEma:v.performanceEma??null,...modeHealth(v)};
 const counts={};for(const v of Object.values(modes))counts[v.state]=(counts[v.state]||0)+1;
 const priorities=Object.entries(modes).filter(([,v])=>v.state==='broken').map(([id,v])=>({project:'flybox',mode:id,action:'repair_adapter',reason:v.reason}));
 const taskCounts={};for(const t of tasks.tasks||[])taskCounts[t.status]=(taskCounts[t.status]||0)+1;return {generatedAt:new Date().toISOString(),build:BUILD,jev:jevStatus(),counts,modes,projects:projects.projects||[],priorities,brain:{taskCounts,tasks:(tasks.tasks||[]).slice(0,30),lavaPending:(lava.items||[]).filter(x=>['pending-approval','proposed','approved','running','copied','completed'].includes(x.status)).length}};
}
function summaryMarkdown(x){
 const lines=[`# FlyBox X ${x.build} — отчёт`,``,`Сформирован: ${x.generatedAt}`,``,`## Состояние режимов`,``,`| Режим | Статус | Исходы | Успехи | Качество |`,`|---|---:|---:|---:|---:|`];
 for(const [id,v] of Object.entries(x.modes||{}))lines.push(`| ${id} | ${v.label} | ${v.outcomes} | ${v.successes} | ${v.performanceEma==null?'—':Math.round(v.performanceEma*100)+'%'} |`);
 lines.push('','## Что чинить первым','');if(x.priorities?.length)for(const p of x.priorities)lines.push(`- **${p.mode}** — ${p.reason}`);else lines.push('- Критических режимов по текущим правилам не найдено.');
 lines.push('','## Project Brain','',`- открыто: ${x.brain?.taskCounts?.open||0}`,`- Lava ждёт подтверждения: ${x.brain?.lavaPending||0}`,'');for(const t of (x.brain?.tasks||[]).filter(t=>t.status==='open').slice(0,12))lines.push(`- **${t.bucket} · P${t.priority}** [${t.project}] ${t.text} → ${executorLabel(t.executor)}`);lines.push('','## Проекты','');for(const p of x.projects||[])lines.push(`- **${p.name}** — ${p.status} · ${p.description||''}`);
 lines.push('','## Jev','',`- configured: ${!!x.jev?.configured}`,`- status: ${x.jev?.status||'—'}`,`- model: ${x.jev?.model||'—'}`,'');return lines.join('\n')+'\n';
}

async function modeInventory(){const modes={};for(const id of CANONICAL_MODES)modes[id]=await fileInfo(path.join(ROOT,'games',id,'index.html'));return {modes,available:CANONICAL_MODES.filter(id=>modes[id].exists),missing:CANONICAL_MODES.filter(id=>!modes[id].exists)}}

const USER_DATA=process.env.FLYBOX_USER_DATA?path.resolve(process.env.FLYBOX_USER_DATA):path.join(DATA,'user');
const EXTERNAL_GAMES_FILE=path.join(USER_DATA,'external-games.json');
await fsp.mkdir(USER_DATA,{recursive:true});
async function readExternalGames(){return readJsonStore(EXTERNAL_GAMES_FILE,{version:1,games:[]})}
async function saveExternalGames(x){return saveJsonStore(EXTERNAL_GAMES_FILE,x)}
function gameSlug(name='game'){return String(name).toLowerCase().replace(/[^a-z0-9а-яё_-]+/gi,'-').replace(/^-+|-+$/g,'').slice(0,48)||'game'}
async function walkFiles(root,maxDepth=4){
 const out=[],skip=new Set(['.git','node_modules','dist','build','.next','.cache','__pycache__','.venv','venv']);
 async function rec(dir,depth){if(depth>maxDepth)return;let ents=[];try{ents=await fsp.readdir(dir,{withFileTypes:true})}catch{return}for(const e of ents){if(skip.has(e.name))continue;const full=path.join(dir,e.name),rel=path.relative(root,full);if(e.isDirectory()){if(/\.app$/i.test(e.name))out.push({full,rel,kind:'app'});else await rec(full,depth+1)}else out.push({full,rel,kind:'file'})}}
 await rec(root,0);return out
}
function entryScore(rel){const b=path.basename(rel).toLowerCase();let n=0;if(b==='index.html'||b==='index.htm')n=120;else if(/^(start|game|play|main)[-_ ]*.*\.html?$/.test(b))n=100;else if(/\.html?$/.test(b))n=70;else if(/^start.*\.(command|sh)$/i.test(b))n=55;else if(/^(run|launch).*\.(command|sh)$/i.test(b))n=50;else if(b==='package.json')n=35;else if(/\.app$/i.test(rel))n=25;n-=rel.split(path.sep).length*2;return n}
async function scanGameFolder(folder){
 const root=await fsp.realpath(path.resolve(folder));const st=await fsp.stat(root);if(!st.isDirectory())throw new Error('Нужно выбрать папку игры');
 const files=await walkFiles(root,5),candidates=[];for(const f of files){const score=entryScore(f.rel);if(score>0)candidates.push({...f,score})}candidates.sort((a,b)=>b.score-a.score);
 let chosen=candidates.find(x=>/\.html?$/i.test(x.rel))||candidates[0]||null;let launchKind='none',entry='';
 if(chosen){entry=chosen.rel;if(/\.html?$/i.test(entry))launchKind='html';else if(/\.(command|sh)$/i.test(entry))launchKind='command';else if(/\.app$/i.test(entry))launchKind='app';else if(path.basename(entry).toLowerCase()==='package.json')launchKind='npm'}
 let packageData=null;try{packageData=JSON.parse(await fsp.readFile(path.join(root,'package.json'),'utf8'))}catch{}
 if(!chosen&&packageData?.scripts?.start){entry='package.json';launchKind='npm'}
 const hay=[path.basename(root),entry,packageData?.name,packageData?.description].filter(Boolean).join(' ').toLowerCase();const profile=/tetris|тетри/i.test(hay)?'tetris':'generic';
 const readLimited=async(file,limit=900000)=>{const fh=await fsp.open(file,'r');try{const st=await fh.stat(),n=Math.min(st.size,limit),buf=Buffer.alloc(n);await fh.read(buf,0,n,0);return buf.toString('utf8')}finally{await fh.close()}};
 const auto=launchKind==='html'?await buildAutoProfile(files,readLimited):{keys:[],metrics:[],terminal:false,policyRisk:false,confidence:0,learningReady:false,policyStatus:'NOT_HTML'};
 return {root,entry,launchKind,profile,auto,candidates:candidates.slice(0,12).map(x=>({rel:x.rel,score:x.score,kind:/\.html?$/i.test(x.rel)?'html':x.kind}))}
}
async function registerExternalGame(folder){
 const scan=await scanGameFolder(folder);if(scan.launchKind==='none')throw new Error('Не нашёл index.html / start*.html / START.command / start.sh / package.json');
 const db=await readExternalGames(),existing=(db.games||[]).find(x=>x.root===scan.root),base=gameSlug(path.basename(scan.root)),id=existing?.id||`${base}-${crypto.createHash('sha1').update(scan.root).digest('hex').slice(0,7)}`,modeId=`ext-${id}`;
 const item={id,modeId,name:path.basename(scan.root),root:scan.root,entry:scan.entry,launchKind:scan.launchKind,profile:scan.profile,auto:scan.auto,embeddable:scan.launchKind==='html',url:scan.launchKind==='html'?`/external-game/${encodeURIComponent(id)}/${scan.entry.split(path.sep).map(encodeURIComponent).join('/')}`:'',linkedAt:existing?.linkedAt||new Date().toISOString(),updatedAt:new Date().toISOString(),candidates:scan.candidates};
 if(existing)Object.assign(existing,item);else(db.games??=[]).push(item);await saveExternalGames(db);await appendLog({event:'external-game-linked',gameId:id,mode:modeId,name:item.name,entry:item.entry,profile:item.profile,launchKind:item.launchKind});return item
}
function capture(cmd,args,opts={}){return new Promise((resolve,reject)=>{const c=spawn(cmd,args,{...opts,stdio:['ignore','pipe','pipe']});let out='',err='';c.stdout?.on('data',d=>out+=d);c.stderr?.on('data',d=>err+=d);c.on('error',reject);c.on('close',code=>code===0?resolve(out.trim()):reject(new Error((err||out||`exit ${code}`).trim())))})}
async function pickGameFolder(){if(process.platform!=='darwin')throw new Error('Автовыбор папки сейчас сделан для macOS');try{return await capture('/usr/bin/osascript',['-e','POSIX path of (choose folder with prompt "Выбери папку игры для FlyBox")'])}catch(e){if(/cancel/i.test(String(e?.message||e)))return '';throw e}}
async function launchExternalGame(item){
 if(item.launchKind==='html')return {ok:true,embedded:true,url:item.url};
 if(item.launchKind==='command'){const child=spawn('/bin/bash',[path.join(item.root,item.entry)],{cwd:item.root,detached:true,stdio:'ignore'});child.unref();return {ok:true,embedded:false,pid:child.pid}}
 if(item.launchKind==='npm'){const child=spawn('npm',['start'],{cwd:item.root,detached:true,stdio:'ignore'});child.unref();return {ok:true,embedded:false,pid:child.pid}}
 if(item.launchKind==='app'){const child=spawn('open',[path.join(item.root,item.entry)],{cwd:item.root,detached:true,stdio:'ignore'});child.unref();return {ok:true,embedded:false,pid:child.pid}}
 throw new Error('Неизвестный способ запуска')
}
async function externalItem(id){const db=await readExternalGames();return (db.games||[]).find(x=>x.id===id)||null}
async function serveExternalGame(req,res,u,method,send){
 const parts=u.pathname.split('/').filter(Boolean);const id=decodeURIComponent(parts[1]||''),item=await externalItem(id);if(!item)return send(404,'external game not found');
 const relParts=parts.slice(2).map(decodeURIComponent),rel=relParts.join(path.sep)||item.entry,rootReal=await fsp.realpath(item.root);let target=path.resolve(rootReal,rel);let targetReal;try{targetReal=await fsp.realpath(target)}catch{return send(404,'not found')};if(!(targetReal===rootReal||targetReal.startsWith(rootReal+path.sep)))return send(403,'forbidden');
 let st=await fsp.stat(targetReal);if(st.isDirectory()){targetReal=path.join(targetReal,'index.html');try{st=await fsp.stat(targetReal)}catch{return send(404,'not found')}}
 const ext=path.extname(targetReal).toLowerCase();if(ext==='.html'||ext==='.htm'){
  let html=await fsp.readFile(targetReal,'utf8');html=html.replace(/<meta[^>]+http-equiv=["']?Content-Security-Policy["']?[^>]*>/gi,'');const src=`/external-adapter.js?mode=${encodeURIComponent(item.modeId)}&profile=${encodeURIComponent(item.profile)}&game=${encodeURIComponent(item.id)}`,profileJson=JSON.stringify(item.auto||{}).replace(/</g,'\u003c'),tag=`<script>window.__FlyBoxAutoProfile=${profileJson};</script><script src="${src}"></script>`;html=/<\/body>/i.test(html)?html.replace(/<\/body>/i,`${tag}</body>`):html+tag;return send(200,method==='HEAD'?'':html,'text/html; charset=utf-8')
 }
 res.writeHead(200,{'content-type':mime[ext]||'application/octet-stream','content-length':st.size,...headers});if(method==='HEAD')return res.end();fs.createReadStream(targetReal).pipe(res)
}

await repairTaskDuplicates();
const server=http.createServer(async(req,res)=>{
 const reqId=`r${++requestSeq}`,start=performance.now(),u=new URL(req.url||'/','http://127.0.0.1'),method=req.method||'GET',client=req.socket.remoteAddress||'',clientSession=req.headers['x-flybox-client-session']||'',pageId=req.headers['x-flybox-page']||'';requestCount++;
 let status=200,bytes=0;const originalWrite=res.write.bind(res),originalEnd=res.end.bind(res);res.write=(chunk,...a)=>{if(chunk)bytes+=Buffer.isBuffer(chunk)?chunk.length:Buffer.byteLength(String(chunk));return originalWrite(chunk,...a)};res.end=(chunk,...a)=>{if(chunk)bytes+=Buffer.isBuffer(chunk)?chunk.length:Buffer.byteLength(String(chunk));return originalEnd(chunk,...a)};
 res.on('finish',()=>appendLog({event:'http-request',reqId,method,path:u.pathname,status:res.statusCode,duration:+(performance.now()-start).toFixed(1),bytes,client,clientSession,pageId}));res.on('error',e=>crashLog('http-response-error',e,{reqId,path:u.pathname}));
 const send=(code,bodyValue,type='text/plain; charset=utf-8',extra={})=>{status=code;if(res.destroyed)return;res.writeHead(code,{'content-type':type,...headers,...extra});res.end(bodyValue)};
 try{
  // A webpage on another domain cannot issue privileged requests through a local browser.
  if(method==='POST'&&u.pathname.startsWith('/api/bridge/')){
   const origin=req.headers.origin;
   if(origin&&origin!==`http://${req.headers.host}`)return send(403,JSON.stringify({error:'cross-origin request blocked'}),mime['.json']);
  }
  // Workflow Lab: fixed allowlisted checks, append-only SHA-256 chain, human-linked proof.
  // No arbitrary command/file path/repository/token input is ever passed to a process.
  if(u.pathname.startsWith('/api/workflow/') && method==='POST'){
   const host=String(req.headers.host||''),origin=String(req.headers.origin||''),site=String(req.headers['sec-fetch-site']||'');
   const type=String(req.headers['content-type']||'').split(';')[0].trim().toLowerCase();
   if(!/^127\.0\.0\.1:\d+$/.test(host)||origin&&origin!==`http://${host}`||site==='cross-site'||type!=='application/json')return send(403,JSON.stringify({error:'Workflow actions require same-origin application/json on loopback'}),mime['.json']);
  }
  // Neon Lines benchmark: local fixed-size simulation; never accepts AI-generated commands.
  if(method==='GET'&&u.pathname==='/api/neon-live/status')return send(200,JSON.stringify(await neonLiveStatus()),mime['.json']);
  if(method==='GET'&&u.pathname==='/api/neon-evaluation/status')return send(200,JSON.stringify(await evaluationArena.status()),mime['.json']);
  if(method==='GET'&&u.pathname==='/api/qa/observatory')return send(200,JSON.stringify(await qaObservatory.current()),mime['.json']);
  if(method==='GET'&&u.pathname==='/api/qa/history')return send(200,JSON.stringify({ok:true,history:await qaObservatory.history(u.searchParams.get('limit'))}),mime['.json']);
  if(method==='POST'&&u.pathname==='/api/qa/snapshot'){
   const host=String(req.headers.host||''),origin=String(req.headers.origin||''),site=String(req.headers['sec-fetch-site']||''),ct=String(req.headers['content-type']||'').split(';')[0].trim().toLowerCase();
   if(!/^127\.0\.0\.1:\d+$/.test(host)||origin&&origin!==`http://${host}`||site==='cross-site'||ct!=='application/json')return send(403,JSON.stringify({error:'QA snapshot requires same-origin application/json on loopback'}),mime['.json']);
   await body(req,1024);return send(200,JSON.stringify({ok:true,snapshot:await qaObservatory.snapshot()}),mime['.json']);
  }
  if(method==='GET'&&u.pathname==='/api/workflow/status')return send(200,JSON.stringify(await workflowLab.status()),mime['.json']);
  if(method==='POST'&&u.pathname==='/api/workflow/run'){
   const input=JSON.parse(await body(req,4096));
   try {const result=await workflowLab.runSuite(String(input.suite||''));return send(200,JSON.stringify(result),mime['.json']);}
   catch(e){const message=String(e?.message||e);const busy=/already running/.test(message);return send(busy?409:400,JSON.stringify({error:message}),mime['.json']);}
  }
  if(method==='POST'&&u.pathname==='/api/workflow/attach'){
   const input=JSON.parse(await body(req,4096));
   try{return send(200,JSON.stringify(await workflowLab.attach({taskId:String(input.taskId||''),evidenceId:String(input.evidenceId||'')})),mime['.json']);}
   catch(e){return send(400,JSON.stringify({error:String(e?.message||e)}),mime['.json']);}
  }
  if(method==='GET'&&u.pathname==='/api/workflow/evidence'){
   try{return send(200,JSON.stringify(await workflowLab.fullEvidence(String(u.searchParams.get('id')||'')),null,2),mime['.json']);}
   catch(e){return send(404,JSON.stringify({error:String(e?.message||e)}),mime['.json']);}
  }
  if(method==='GET'&&u.pathname==='/api/workflow/handoff'){
   try{const md=await workflowLab.handoff(String(u.searchParams.get('taskId')||''));return send(200,md,'text/markdown; charset=utf-8',{'content-disposition':'attachment; filename="codex-handoff.md"','cache-control':'no-store'});}
   catch(e){return send(404,JSON.stringify({error:String(e?.message||e)}),mime['.json']);}
  }
  if(method==='GET'&&u.pathname==='/api/bridge/health'){const h=await bridgeHealth();return send(200,JSON.stringify({...h,broker:await modelBroker.status(h)}),mime['.json']);}
  if(method==='POST'&&u.pathname==='/api/bridge/chat'){
   const input=JSON.parse(await body(req,24_000));let selected=null;
   try{if(!input.model){const h=await bridgeHealth();selected=await modelBroker.select(h,{capability:String(input.capability||'chat'),backend:String(input.backend||'')});if(!selected.ok)throw new Error('Model Broker: '+selected.reason);input.model=selected.model;input.backend=selected.backend}else selected={ok:true,model:String(input.model),backend:String(input.backend||'ollama'),reason:'explicit model/backend'};const output=await bridgeChat(input);await modelBroker.record({...output,ok:true});await appendLog({event:'gateway-chat-complete',model:output.model,backend:output.backend,mode:output.mode,requestId:output.requestId,latencyMs:output.latencyMs,verified:false,brokerReason:selected.reason});return send(200,JSON.stringify({ok:true,...output,brokerSelection:selected}),mime['.json'])}
   catch(e){await modelBroker.record({model:String(input.model||''),backend:String(input.backend||'ollama'),mode:String(input.mode||'ask'),ok:false,error:String(e?.message||e)});await appendLog({event:'gateway-chat-unavailable',model:String(input.model||'').slice(0,100),error:String(e?.message||e).slice(0,250)});return send(503,JSON.stringify({error:String(e?.message||e),brokerSelection:selected}),mime['.json'])}
  }
  if(method==='POST'&&u.pathname==='/api/bridge/review'){
   const input=JSON.parse(await body(req,10_000));const id=String(input.taskId||''),db=await readTasks(),task=db.tasks.find(x=>x.id===id);
   if(!task)return send(404,JSON.stringify({error:'task not found'}),mime['.json']);
   const msg=`Задача: ${task.text}\nПроект: ${task.project}\nДействие Jev: ${task.action}\nИсполнитель: ${task.executor}\nПриоритет: ${task.priority}/10\nРиск: ${task.risk}/10\nРешение: ${task.provider}`;
   try{let selected={ok:true,model:String(input.model||''),backend:String(input.backend||''),reason:'explicit model/backend'};if(!input.model){const h=await bridgeHealth();selected=await modelBroker.select(h,{capability:'review',backend:String(input.backend||'')});if(!selected.ok)throw new Error('Model Broker: '+selected.reason)}const output=await bridgeChat({text:msg,context:'Это только независимая рецензия, никакие действия выполнять нельзя.',model:input.model||selected.model,backend:input.backend||selected.backend||'ollama',mode:'review'});await modelBroker.record({...output,ok:true});const review={at:new Date().toISOString(),taskId:id,model:output.model,backend:output.backend,requestId:output.requestId,answer:output.answer,source:'local-model-unverified',brokerReason:selected.reason};await fsp.appendFile(path.join(DATA,'local-reviews.ndjson'),JSON.stringify(review)+'\n');await appendLog({event:'gateway-task-review',taskId:id,model:output.model,requestId:output.requestId,latencyMs:output.latencyMs});return send(200,JSON.stringify({ok:true,review,brokerSelection:selected}),mime['.json'])}
   catch(e){return send(503,JSON.stringify({error:String(e?.message||e)}),mime['.json'])}
  }
  if(method==='GET'&&u.pathname==='/api/bridge/reviews'){
   let raw='';try{raw=await fsp.readFile(path.join(DATA,'local-reviews.ndjson'),'utf8')}catch{}
   const reviews=raw.split('\n').filter(Boolean).slice(-30).reverse().flatMap(line=>{try{return [JSON.parse(line)]}catch{return []}});return send(200,JSON.stringify({reviews}),mime['.json']);
  }
  if(method==='GET'&&u.pathname==='/api/core/status')return send(200,JSON.stringify(await corePlatform.status()),mime['.json']);
  if(method==='GET'&&u.pathname==='/api/core/run'){const taskId=String(u.searchParams.get('taskId')||'').trim(),runId=String(u.searchParams.get('runId')||('brain-'+taskId)).trim();if(!runId||runId==='brain-')return send(400,JSON.stringify({error:'taskId or runId required'}),mime['.json']);return send(200,JSON.stringify(await corePlatform.runDetail(runId)),mime['.json']);}
  if(method==='GET'&&u.pathname==='/api/core/capabilities'){const target=String(u.searchParams.get('target')||'brain');if(!['brain','lava','coding_agent','flybox','gateway'].includes(target))return send(400,JSON.stringify({error:'unknown fixed capability target'}),mime['.json']);return send(200,JSON.stringify(await corePlatform.capabilities(target)),mime['.json']);}
  if(method==='POST'&&u.pathname==='/api/core/migrate'){const db=await readTasks(),result=await corePlatform.migrateTasks(db.tasks||[]);await appendLog({event:'core-platform-migrate',seen:result.seen,created:result.created});return send(200,JSON.stringify(result),mime['.json']);}
  if(method==='GET'&&u.pathname==='/api/health'){const s=await readState(),sf=await fileInfo(STATE),lf=await fileInfo(SESSION),core=await corePlatform.status().catch(e=>({ok:false,error:String(e?.message||e)}));return send(200,JSON.stringify({ok:true,build:BUILD,pid:process.pid,sessionId,uptime:process.uptime(),startedAt:new Date(startedAt).toISOString(),revision:stateRevision(s),state:'data/flybrain.json',stateBytes:sf.bytes,log:'logs/flybox-session.ndjson',logBytes:lf.bytes,requests:requestCount,errors:errorCount,flyBrain:{engine:'flybrain-dqn-local/1',localOnly:true,externalBrains:false,legacyBrainsUsed:false,modes:Object.keys(s.modes||{}).length},jev:jevStatus(),gateway:getBridgeConfig(),lava:lavaBridge.config(),github:githubEvidence.configured(),corePlatform:{ok:core.ok!==false,build:core.build||null,runs:core.ago?.runs||0,verdicts:core.eie?.verdicts||0}}),mime['.json'])}
  if(method==='GET'&&u.pathname==='/api/modes')return send(200,JSON.stringify(await modeInventory()),mime['.json']);
  if(method==='POST'&&u.pathname==='/api/skill-truth/reset-learned'){const input=JSON.parse(await body(req,4096)),mode=String(input.mode||'').trim();if(!mode)return send(400,JSON.stringify({error:'mode required'}),mime['.json']);const samples=await filterNdjsonFile(SKILL_EVAL,r=>!(r?.mode===mode&&r?.policyMode==='learned'));let neon=null;if(mode==='neon-lines')neon=await filterNdjsonFile(NEON_LIVE,r=>r?.evaluationMode!=='learned');return send(200,JSON.stringify({ok:true,mode,samples,neon,note:'FlyBrain reset invalidates learned evaluation only; ZERO evidence is preserved.'}),mime['.json'])}
  if(method==='POST'&&u.pathname==='/api/skill-truth/reset-all'){const a=await filterNdjsonFile(SKILL_EVAL,()=>false),b=await filterNdjsonFile(NEON_LIVE,()=>false);await appendLog({event:'flybrain-evaluation-reset-all',level:'warn',removedSkillSamples:a.removed,removedNeonEpisodes:b.removed});return send(200,JSON.stringify({ok:true,skillEvaluation:a,neonEvaluation:b}),mime['.json'])}
  if(method==='GET'&&u.pathname==='/api/skill-truth')return send(200,JSON.stringify(await skillTruth.status()),mime['.json']);
  if(method==='GET'&&u.pathname==='/api/flybrain/learning-curve'){const mode=String(u.searchParams.get('mode')||'').trim();if(!mode)return send(400,JSON.stringify({error:'mode required'}),mime['.json']);const st=await readState(),m=st.modes?.[mode]||null;return send(200,JSON.stringify({ok:true,mode,build:BUILD,engine:'flybrain-dqn-local/1',outcomes:Number(m?.outcomes)||0,trainingSteps:Number(m?.trainingSteps)||0,trend:learningTrend(m?.history||[]),note:'LIVE trend is descriptive TRAIN telemetry. Proof of learning still requires frozen ZERO vs LEARNED evaluation.'}),mime['.json']);}
  if(method==='GET'&&u.pathname==='/api/external-games')return send(200,JSON.stringify(await readExternalGames()),mime['.json']);
  if(method==='POST'&&u.pathname==='/api/external-games/pick'){const folder=await pickGameFolder();if(!folder)return send(200,JSON.stringify({ok:false,cancelled:true}),mime['.json']);const game=await registerExternalGame(folder);return send(200,JSON.stringify({ok:true,game}),mime['.json']);}
  if(method==='POST'&&u.pathname==='/api/external-games/register-path'){const input=JSON.parse(await body(req,120_000)),game=await registerExternalGame(String(input.path||''));return send(200,JSON.stringify({ok:true,game}),mime['.json']);}
  if(method==='POST'&&u.pathname.startsWith('/api/external-games/')&&u.pathname.endsWith('/launch')){const id=decodeURIComponent(u.pathname.split('/')[3]||''),game=await externalItem(id);if(!game)return send(404,'game not found');const result=await launchExternalGame(game);await appendLog({event:'external-game-launch',gameId:id,mode:game.modeId,embedded:!!result.embedded});return send(200,JSON.stringify({ok:true,game,result}),mime['.json']);}
  if(method==='GET'&&u.pathname==='/api/meta/status'){const js=jevStatus();return send(200,JSON.stringify({ok:true,provider:jevProvider.canCall()?'jev':'local-fallback',...js}),mime['.json']);}
  if(method==='GET'&&u.pathname==='/api/jev/decisions'){const rows=await readJevDecisions(u.searchParams.get('limit'));const byProvider={};for(const row of rows)byProvider[row.provider]=(byProvider[row.provider]||0)+1;return send(200,JSON.stringify({ok:true,status:jevStatus(),count:rows.length,byProvider,decisions:rows}),mime['.json']);}
  if(method==='GET'&&u.pathname==='/api/jev/metrics')return send(200,JSON.stringify({ok:true,...await decisionFabricMetrics()}),mime['.json']);
  if(method==='GET'&&u.pathname==='/api/skills'){const lc=lavaBridge.config();return send(200,JSON.stringify(publicSkillRegistry({lava:lc.online?'automatic-bridge':lc.configured?'configured-unverified':'manual-bridge'})),mime['.json']);}
  if(method==='GET'&&u.pathname==='/api/knowledge/status')return send(200,JSON.stringify(await knowledgeVault.status(u.searchParams.get('limit'))),mime['.json']);
  if(method==='GET'&&u.pathname==='/api/model-broker/status'){const h=await bridgeHealth();return send(200,JSON.stringify({ok:true,health:h,...await modelBroker.status(h)}),mime['.json']);}
  if(method==='POST'&&u.pathname==='/api/jev/probe'){const result=await jevProvider.probe();await appendLog({event:'jev-provider-probe',ok:!!result.ok,provider:result.provider,status:result.status,model:result.model});return send(result.ok?200:503,JSON.stringify(result),mime['.json']);}
  if(method==='GET'&&u.pathname==='/api/lava/bridge/health')return send(200,JSON.stringify(await lavaBridge.health()),mime['.json']);
  if(method==='POST'&&u.pathname==='/api/lava/execute'){
   const input=JSON.parse(await body(req,80_000)),q=await readLavaQueue(),it=q.items.find(x=>x.id===String(input.id||''));if(!it)return send(404,JSON.stringify({error:'item not found'}),mime['.json']);if(it.status!=='approved')return send(409,JSON.stringify({error:'Lava Action Driver запускается только после approved'}),mime['.json']);
   try{const result=await lavaBridge.execute({schemaVersion:it.schemaVersion,taskId:it.taskId,project:it.project,actionType:it.actionType,args:it.args,risk:it.risk,requiresConfirmation:it.requiresConfirmation,expectedResult:it.expectedResult,timeoutMs:it.timeoutMs,idempotencyKey:it.fingerprint,approval:{approvedAt:it.approvedAt||it.updatedAt}});await applyLavaDriverResult(it,result,'lava-driver-execute');await saveLavaQueue(q);await appendLog({event:'lava-driver-execute',lavaId:it.id,taskId:it.taskId,externalActionId:it.externalActionId,status:it.status,verification:it.verification});return send(200,JSON.stringify({ok:true,item:it,driver:result}),mime['.json'])}catch(e){await appendLog({event:'lava-driver-error',level:'warn',lavaId:it.id,taskId:it.taskId,error:String(e?.message||e).slice(0,300)});return send(503,JSON.stringify({error:String(e?.message||e),bridge:lavaBridge.config()}),mime['.json'])}
  }
  if(method==='POST'&&u.pathname==='/api/lava/sync'){
   const input=JSON.parse(await body(req,40_000)),q=await readLavaQueue(),it=q.items.find(x=>x.id===String(input.id||''));if(!it)return send(404,JSON.stringify({error:'item not found'}),mime['.json']);if(!it.externalActionId)return send(409,JSON.stringify({error:'У пункта нет externalActionId; сначала нужен реальный execute'}),mime['.json']);
   try{const result=await lavaBridge.poll(it.externalActionId);await applyLavaDriverResult(it,result,'lava-driver-sync');await saveLavaQueue(q);await appendLog({event:'lava-driver-sync',lavaId:it.id,taskId:it.taskId,externalActionId:it.externalActionId,status:it.status,verification:it.verification});return send(200,JSON.stringify({ok:true,item:it,driver:result}),mime['.json'])}catch(e){return send(503,JSON.stringify({error:String(e?.message||e),bridge:lavaBridge.config()}),mime['.json'])}
  }
  if(method==='GET'&&u.pathname==='/api/coding/github/status')return send(200,JSON.stringify({ok:true,...githubEvidence.configured()}),mime['.json']);
  if(method==='GET'&&u.pathname==='/api/coding/evidence')return send(200,JSON.stringify({ok:true,evidence:await readCodingEvidence(u.searchParams.get('limit'),String(u.searchParams.get('taskId')||''))}),mime['.json']);
  if(method==='POST'&&u.pathname==='/api/coding/github-verify'){
   const input=JSON.parse(await body(req,120_000)),taskId=String(input.taskId||''),db=await readTasks(),task=db.tasks.find(x=>x.id===taskId);if(!task)return send(404,JSON.stringify({error:'task not found'}),mime['.json']);if(task.executor!=='coding_agent')return send(409,JSON.stringify({error:'GitHub evidence verifier предназначен для coding_agent task'}),mime['.json']);
   try{const evidence=await githubEvidence.verify(input),row={id:crypto.randomUUID(),at:new Date().toISOString(),taskId,decisionId:task.decisionId||null,evidence};await fsp.appendFile(CODING_EVIDENCE,JSON.stringify(row)+'\n',{mode:0o600});task.codingEvidence=[...(Array.isArray(task.codingEvidence)?task.codingEvidence:[]).slice(-14),{id:row.id,at:row.at,repo:evidence.repo,commitSha:evidence.commit?.sha||String(input.commitSha||''),prUrl:evidence.pr?.url||String(input.prUrl||''),verification:evidence.verification,qaVerified:evidence.qaVerified}];task.updatedAt=row.at;await saveTasks(db);if(evidence.qaVerified)await setTaskStatus(task.id,'done',{verification:'tool-verified',source:'github-readonly-verifier',evidence:{codingEvidenceId:row.id,repo:evidence.repo,commitSha:evidence.commit?.sha,prUrl:evidence.pr?.url||null,checks:evidence.checks}});await appendLog({event:'coding-github-evidence',taskId,decisionId:task.decisionId||'',verification:evidence.verification,qaVerified:evidence.qaVerified,repo:evidence.repo});return send(200,JSON.stringify({ok:true,row,taskClosed:!!evidence.qaVerified}),mime['.json'])}catch(e){return send(400,JSON.stringify({error:String(e?.message||e)}),mime['.json'])}
  }
  if(method==='POST'&&u.pathname==='/api/meta/decide'){const raw=await body(req,400_000),state=JSON.parse(raw);let decision;try{decision=await jevMetaDecision(state);await appendLog({event:decision.provider==='jev'?'meta-server-decision':'meta-server-local',mode:state?.mode||'',provider:decision.provider,providerStatus:decision.providerStatus||'',requiresCard:!!decision.requiresCard,nextStep:decision.nextStep,transferSkill:decision.transferSkill,masteredProbability:decision.masteredProbability,needsStrategyChangeProbability:decision.needsStrategyChangeProbability})}catch(e){decision={...localMetaDecision(state),providerStatus:jevStatus().status,error:String(e?.message||e)};await appendLog({event:'meta-server-fallback',level:'warn',mode:state?.mode||'',error:String(e?.message||e),nextStep:decision.nextStep})}return send(200,JSON.stringify(decision),mime['.json'])}
  {const m=u.pathname.match(/^\/api\/projects\/([^/]+)\/detail$/);if(method==='GET'&&m)return send(200,JSON.stringify(await buildProjectDetail(decodeURIComponent(m[1]))),mime['.json']);}
  {const m=u.pathname.match(/^\/api\/projects\/([^/]+)\/next-action$/);if(method==='POST'&&m)return send(200,JSON.stringify(await projectNextAction(decodeURIComponent(m[1]))),mime['.json']);}
  if(method==='GET'&&u.pathname==='/api/projects')return send(200,JSON.stringify(await readProjects()),mime['.json']);
  if(method==='POST'&&u.pathname==='/api/projects/event'){const e=JSON.parse(await body(req,400_000));const evt={ts:new Date().toISOString(),project:String(e.project||'unknown'),type:String(e.type||'event'),status:String(e.status||''),summary:String(e.summary||'').slice(0,2000),metrics:e.metrics||null};await fsp.appendFile(PROJECT_EVENTS,JSON.stringify(evt)+'\n');const reg=await readProjects(),p=(reg.projects||[]).find(x=>x.id===evt.project);if(p){p.status=evt.status||p.status;p.lastEvent=evt.ts;p.lastSummary=evt.summary;await saveProjects(reg)}return send(200,JSON.stringify({ok:true,event:evt}),mime['.json']);}
  if(method==='POST'&&u.pathname==='/api/projects/route'){const item=JSON.parse(await body(req,400_000));const decision=await routeProjectItem(item);await appendLog({event:'project-route',provider:decision.provider,project:decision.project,action:decision.action,priority:decision.priority});return send(200,JSON.stringify(decision),mime['.json']);}
  if(method==='POST'&&u.pathname==='/api/projects/register'){const input=JSON.parse(await body(req,400_000));return send(200,JSON.stringify({ok:true,project:await registerProject(input)}),mime['.json']);}
  if(method==='POST'&&u.pathname==='/api/projects/link-folder'){const input=JSON.parse(await body(req,80_000));return send(200,JSON.stringify({ok:true,project:await linkProjectFolder(String(input.id||''))}),mime['.json']);}
  if(method==='POST'&&u.pathname==='/api/projects/launch'){const input=JSON.parse(await body(req,80_000));return send(200,JSON.stringify({ok:true,project:await launchProject(String(input.id||''))}),mime['.json']);}
  if(method==='GET'&&u.pathname==='/api/brain/tasks')return send(200,JSON.stringify(await readTasks()),mime['.json']);
  if(method==='POST'&&u.pathname==='/api/brain/inbox'){const input=JSON.parse(await body(req,400_000));return send(200,JSON.stringify({ok:true,...await createBrainTask(input)}),mime['.json']);}
  if(method==='POST'&&u.pathname==='/api/brain/task-status'){const input=JSON.parse(await body(req,80_000));return send(200,JSON.stringify({ok:true,task:await setTaskStatus(String(input.id||''),String(input.status||'open'),{source:'manual-ui',verification:String(input.verification||'unverified'),evidence:input.evidence&&typeof input.evidence==='object'?input.evidence:null})}),mime['.json']);}
  if(method==='GET'&&u.pathname==='/api/lava/queue')return send(200,JSON.stringify(await readLavaQueue()),mime['.json']);
  if(method==='POST'&&u.pathname==='/api/lava/transition'){const input=JSON.parse(await body(req,120_000)),q=await readLavaQueue(),it=q.items.find(x=>x.id===String(input.id||''));if(!it)return send(404,JSON.stringify({error:'item not found'}),mime['.json']);const next=String(input.status||''),allowed={'pending-approval':['approved','failed'],proposed:['approved','failed'],approved:['running','copied','failed'],running:['completed','failed'],copied:['completed','failed'],completed:['verified','failed'],failed:[]},from=String(it.status||'proposed');if(!(allowed[from]||[]).includes(next))return send(409,JSON.stringify({error:`Недопустимый переход Lava: ${from} → ${next}`}),mime['.json']);if(['completed','failed','verified'].includes(next)&&String(input.result||'').trim().length<8)return send(400,JSON.stringify({error:'Для completed/failed/verified нужен фактический результат (минимум 8 символов)'}),mime['.json']);it.status=next;it.updatedAt=new Date().toISOString();it.history=[...(Array.isArray(it.history)?it.history:[]).slice(-30),{at:it.updatedAt,status:next,source:'transition'}];if(next==='approved'){it.approvedAt=it.updatedAt;const db=await readTasks(),task=(db.tasks||[]).find(x=>x.id===it.taskId);if(task){try{await corePlatform.approveTask(task,'approved','user','Lava action approved by user')}catch(e){await appendLog({event:'core-platform-approval-failed',level:'warn',taskId:it.taskId,error:String(e?.message||e)})}}}if(next==='running')it.startedAt=it.updatedAt;if(next==='completed'||next==='failed'){it.finishedAt=it.updatedAt;it.result=String(input.result||'').trim();it.verification=next==='completed'?'pending-verification':'failed'}if(next==='verified'){it.verifiedAt=it.updatedAt;it.result=String(input.result||it.result||'').trim();it.verification='user-verified';await setTaskStatus(it.taskId,'done',{verification:'user-verified',source:'lava',evidence:{lavaId:it.id,fingerprint:it.fingerprint||null,result:it.result}})}else if(next==='failed')await setTaskStatus(it.taskId,'failed',{verification:'failed',source:'lava',evidence:{lavaId:it.id,fingerprint:it.fingerprint||null,result:it.result}});await saveLavaQueue(q);await appendLog({event:'lava-transition',lavaId:it.id,taskId:it.taskId,from,status:next,verification:it.verification});return send(200,JSON.stringify({ok:true,item:it}),mime['.json']);}
  if(method==='POST'&&u.pathname==='/api/lava/ack'){const input=JSON.parse(await body(req,80_000)),q=await readLavaQueue(),it=q.items.find(x=>x.id===String(input.id||''));if(!it)return send(404,JSON.stringify({error:'item not found'}),mime['.json']);if(!['proposed','approved'].includes(it.status))return send(409,JSON.stringify({error:'Lava item уже передан или завершён'}),mime['.json']);it.status='copied';it.updatedAt=new Date().toISOString();it.approvedAt=it.approvedAt||it.updatedAt;it.history=[...(Array.isArray(it.history)?it.history:[]).slice(-30),{at:it.updatedAt,status:'copied',source:'manual-copy'}];await saveLavaQueue(q);await appendLog({event:'lava-queue-copied',lavaId:it.id,taskId:it.taskId});return send(200,JSON.stringify({ok:true,item:it}),mime['.json']);}
  if(method==='POST'&&u.pathname==='/api/lava/finish'){const input=JSON.parse(await body(req,80_000)),q=await readLavaQueue(),it=q.items.find(x=>x.id===String(input.id||''));if(!it)return send(404,JSON.stringify({error:'item not found'}),mime['.json']);if(!['copied','running','completed'].includes(it.status)||!['done','failed'].includes(input.status)||typeof input.result!=='string'||input.result.trim().length<8||input.result.length>4000)return send(400,JSON.stringify({error:'Нужен переданный/запущенный пункт, статус done/failed и описание фактического результата'}),mime['.json']);it.result=input.result.trim();it.updatedAt=new Date().toISOString();if(input.status==='failed'){it.status='failed';it.verification='failed';it.finishedAt=it.updatedAt;await setTaskStatus(it.taskId,'failed',{verification:'failed',source:'lava',evidence:{lavaId:it.id,fingerprint:it.fingerprint||null,result:it.result}})}else if(it.status==='completed'){it.status='verified';it.verification='user-verified';it.verifiedAt=it.updatedAt;await setTaskStatus(it.taskId,'done',{verification:'user-verified',source:'lava',evidence:{lavaId:it.id,fingerprint:it.fingerprint||null,result:it.result}})}else{it.status='completed';it.verification='pending-verification';it.finishedAt=it.updatedAt}it.history=[...(Array.isArray(it.history)?it.history:[]).slice(-30),{at:it.updatedAt,status:it.status,source:'finish'}];await saveLavaQueue(q);await appendLog({event:'lava-queue-result',lavaId:it.id,taskId:it.taskId,status:it.status,verification:it.verification});return send(200,JSON.stringify({ok:true,item:it}),mime['.json']);}
  if(method==='GET'&&u.pathname==='/api/report/summary')return send(200,JSON.stringify(await buildSummary()),mime['.json']);
  if(method==='GET'&&u.pathname==='/api/report/download'){const x=await buildSummary();await fsp.mkdir(REPORTS,{recursive:true});const md=summaryMarkdown(x),name=`flybox-report-${new Date().toISOString().replace(/[:.]/g,'-')}.md`;await fsp.writeFile(path.join(REPORTS,name),md);return send(200,md,'text/markdown; charset=utf-8',{'content-disposition':`attachment; filename="${name}"`});}
  if(method==='GET'&&u.pathname==='/api/state')return send(200,JSON.stringify(await readState()),mime['.json']);
  if(method==='POST'&&u.pathname==='/api/state'){const raw=await body(req),next=JSON.parse(raw);if(!next||typeof next!=='object'||typeof next.modes!=='object')throw new Error('bad state');const saved=await saveState(next);return send(200,JSON.stringify({ok:true,revision:stateRevision(saved),updatedAt:saved.updatedAt,bytes:Buffer.byteLength(raw)}),mime['.json'])}
  if(method==='DELETE'&&u.pathname==='/api/state'){await saveState(blank());return send(204,'')}
  if(method==='POST'&&u.pathname==='/api/log'){let p;try{p=JSON.parse(await body(req,6_000_000))}catch(e){p={event:'raw-log-parse-error',level:'error',error:String(e?.message||e)}}await appendLog(p);return send(204,'')}
  if(method==='GET'&&u.pathname==='/api/log'){if(u.searchParams.get('download')==='1'){let txt='';try{txt=await fsp.readFile(SESSION,'utf8')}catch{}return send(200,txt,'application/x-ndjson; charset=utf-8',{'content-disposition':'attachment; filename="flybox-session.ndjson"'})}return send(200,JSON.stringify({events:await readLog(u.searchParams.get('limit'),u.searchParams.get('mode')||'',u.searchParams.get('errors')==='1',u.searchParams.get('decision')||'')}),mime['.json'])}
  if(method==='DELETE'&&u.pathname==='/api/log'){await fsp.writeFile(SESSION,'');await appendLog({event:'log-cleared',sessionId});return send(204,'')}
  if(method==='GET'&&u.pathname==='/api/diagnostics'){const s=await readState(),events=await readLog(1600,'',false,''),byEvent={},byMode={};for(const e of events){byEvent[e.event]=(byEvent[e.event]||0)+1;if(e.mode)byMode[e.mode]=(byMode[e.mode]||0)+1}return send(200,JSON.stringify({build:BUILD,serverSession:sessionId,pid:process.pid,uptime:process.uptime(),requests:requestCount,errors:errorCount,stateRevision:stateRevision(s),flyBrain:{engine:'flybrain-dqn-local/1',localOnly:true,externalBrains:false,legacyBrainsUsed:false},modes:Object.fromEntries(Object.entries(s.modes||{}).map(([k,v])=>[k,{decisions:v.decisions||0,outcomes:v.outcomes||0,trainingSteps:v.trainingSteps||0,replaySize:Array.isArray(v.replay)?v.replay.length:0,contexts:Object.keys(v.contexts||{}).length,revision:v.revision||0}])),recent:{byEvent,byMode},trace:traceSummary(events)}),mime['.json'])}
  if(method==='GET'&&u.pathname==='/api/diagnostic-export'){const s=await readState(),events=await readAllLog(),sf=await fileInfo(STATE),lf=await fileInfo(SESSION);let startup='',preflight=null;try{startup=await fsp.readFile(path.join(LOGS,'startup.log'),'utf8')}catch{}try{preflight=JSON.parse(await fsp.readFile(path.join(LOGS,'preflight.json'),'utf8'))}catch{}const payload={generatedAt:new Date().toISOString(),build:BUILD,purpose:'ПОЛНАЯ диагностика одним файлом: состояние + весь текущий журнал + запуск + preflight + QA/Evaluation',server:{sessionId,pid:process.pid,uptime:process.uptime(),startedAt:new Date(startedAt).toISOString(),requests:requestCount,errors:errorCount,node:process.version,platform:process.platform,arch:process.arch},files:{state:sf,log:lf},flyBrain:{engine:'flybrain-dqn-local/1',localOnly:true,externalBrains:false,legacyBrainsUsed:false},jev:jevStatus(),qaObservatory:await qaObservatory.current(),corePlatform:await corePlatform.status().catch(e=>({ok:false,error:String(e?.message||e)})),neonEvaluation:await evaluationArena.status(),skillTruth:await skillTruth.status(),trace:traceSummary(events),state:s,startupLog:startup.slice(-200000),preflight,events};return send(200,JSON.stringify(payload,null,2)+'\n',mime['.json'],{'content-disposition':`attachment; filename=\"flybox-v51-diagnostic-${new Date().toISOString().replace(/[:.]/g,'-')}.json\"`})}
  if((method==='GET'||method==='HEAD')&&u.pathname.startsWith('/external-game/'))return serveExternalGame(req,res,u,method,send);
  // Локальная сборка без общего лидерборда сайта: игра спрашивает его, отвечаем пустым списком, а не 404.
  if(u.pathname==='/api/leaderboard/scores')return send(200,JSON.stringify({scores:[]}),mime['.json']);
  if(u.pathname==='/api/leaderboard/session')return send(200,JSON.stringify({token:''}),mime['.json']);
  if(method!=='GET'&&method!=='HEAD')return send(405,'method not allowed');
  if(u.pathname==='/muha'){res.writeHead(302,{location:'/muha/'});return res.end()}
  let p=safePath(req.url||'/');if(!p)return send(403,'forbidden');let st;try{st=await fsp.stat(p)}catch{return send(404,'not found')};if(st.isDirectory())p=path.join(p,'index.html');try{st=await fsp.stat(p)}catch{return send(404,'not found')};res.writeHead(200,{'content-type':mime[path.extname(p).toLowerCase()]||'application/octet-stream','content-length':st.size,...headers});if(method==='HEAD')return res.end();const stream=fs.createReadStream(p);stream.on('error',e=>{crashLog('static-stream-error',e,{reqId,path:p});try{res.destroy()}catch{}});stream.pipe(res)
 }catch(e){status=500;await crashLog('request-error',e,{reqId,method,path:u.pathname});if(!res.headersSent)send(500,String(e?.message||e));else try{res.destroy()}catch{}}
});
server.on('clientError',(err,socket)=>{errorCount++;appendLog({event:'server-client-error',level:'error',error:String(err?.message||err)});try{socket.end('HTTP/1.1 400 Bad Request\r\n\r\n')}catch{}});
let listening=false;for(const port of [...(Number(process.env.FLYBOX_PORT)?[Number(process.env.FLYBOX_PORT)]:[]),4280,4281,0]){const ok=await new Promise(resolve=>{const err=()=>{server.off('listening',yes);resolve(false)},yes=()=>{server.off('error',err);resolve(true)};server.once('error',err);server.once('listening',yes);server.listen(port,'127.0.0.1')});if(ok){listening=true;break}}
if(!listening)process.exit(2);const port=server.address().port,url=`http://127.0.0.1:${port}/`;await fsp.writeFile(path.join(DATA,'runtime.json'),JSON.stringify({build:BUILD,port,url,pid:process.pid,sessionId,startedAt:new Date(startedAt).toISOString()},null,2)+'\n');await appendLog({event:'server-listening',port,url,pid:process.pid});console.log(`FLYBOX_PORT=${port}`);console.log(`Jev + Lava + Gateway · Project Brain ${url}`);console.log(`BUILD=${BUILD}`);
if(process.argv.includes('--open')){const cmd=process.platform==='darwin'?'open':process.platform==='win32'?'cmd':'xdg-open',args=process.platform==='win32'?['/c','start',url]:[url];try{spawn(cmd,args,{detached:true,stdio:'ignore'}).unref()}catch(e){await crashLog('browser-open-error',e)}}
const shutdown=async signal=>{clearInterval(heartbeat);await appendLog({event:'server-shutdown',signal,uptime:process.uptime(),requests:requestCount,errors:errorCount});server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),1500).unref()};process.on('SIGINT',()=>shutdown('SIGINT'));process.on('SIGTERM',()=>shutdown('SIGTERM'));
