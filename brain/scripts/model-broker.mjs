// v43 Model Broker: combines committed Gateway benchmark evidence with runtime call telemetry.
// Routing score follows the transparent quality/reliability/latency weighting harvested from the user's tested MeshBench project, without importing its separate control-plane.
// It never claims benchmark quality for an unmeasured model and never executes model output.
import fsp from 'node:fs/promises';
import path from 'node:path';

const clamp=(v,n)=>String(v??'').slice(0,n);
const avg=a=>a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length):null;
const percentile=(a,p)=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.max(0,Math.ceil(p*s.length)-1))]};

const finite=v=>Number.isFinite(Number(v));
function routingScore(profile){
 const bm=profile.benchmark||null,rt=profile.runtime||{};
 const quality=finite(bm?.meanScore)?Number(bm.meanScore):null;
 const reliability=finite(bm?.passRate)?Number(bm.passRate):(finite(rt.successRate)?Number(rt.successRate):null);
 const latency=finite(rt.meanLatencyMs)?Number(rt.meanLatencyMs):(finite(bm?.medianLatencyMs)?Number(bm.medianLatencyMs):null);
 // Do not invent missing quality. Unbenchmarked profiles get no quality points and are clearly marked unmeasured.
 const qualityPoints=quality==null?0:Math.max(0,Math.min(1,quality))*70;
 const reliabilityPoints=reliability==null?0:Math.max(0,Math.min(1,reliability))*25;
 const latencyPenalty=latency==null?0:Math.min(Math.max(0,latency)/1000,10)*1.5;
 return {score:Math.round((qualityPoints+reliabilityPoints-latencyPenalty)*1000)/1000,qualityMeasured:quality!=null,quality,reliability,latencyMs:latency,components:{qualityPoints:Math.round(qualityPoints*1000)/1000,reliabilityPoints:Math.round(reliabilityPoints*1000)/1000,latencyPenalty:Math.round(latencyPenalty*1000)/1000}};
}

function capabilities(name=''){
 const s=name.toLowerCase(),out=new Set(['chat','review','structured-assist']);
 if(/coder|code|qwen3|llama|mistral|gemma/.test(s))out.add('code-review');
 if(/vision|vl|llava|pixtral/.test(s))out.add('vision');
 if(/embed/.test(s))out.add('embeddings');
 return [...out];
}
async function json(file){try{return JSON.parse(await fsp.readFile(file,'utf8'))}catch{return null}}
async function loadBenchmarks(gatewayRoot){
 const dir=path.join(gatewayRoot,'evaluations','benchmarks');let names=[];try{names=await fsp.readdir(dir)}catch{return []}
 const rows=[];
 for(const name of names.filter(x=>x.endsWith('.json'))){const d=await json(path.join(dir,name));if(!d)continue;
  if(Array.isArray(d.backends))for(const b of d.backends){if(!b?.model)continue;rows.push({source:d.id||name,recordedAt:d.recorded_at||null,model:String(b.model),backend:String(b.backend||''),runs:Number(b.runs)||0,passed:Number(b.passed)||0,passRate:Number(b.pass_rate),meanScore:Number(b.mean_score),medianLatencyMs:Number(b.latency_ms?.median)||null,p95LatencyMs:Number(b.latency_ms?.p95)||null});}
  else if(d.model)rows.push({source:d.id||name,recordedAt:d.recorded_at||null,model:String(d.model),backend:String(d.provider||''),runs:Number(d.runs)||0,passed:Number(d.passed)||0,passRate:Number(d.pass_rate),meanScore:Number(d.mean_score),medianLatencyMs:Number(d.latency_ms?.median)||null,p95LatencyMs:Number(d.latency_ms?.p95)||null});
 }
 // Keep the freshest/more specific profile per backend/model.
 const map=new Map();for(const r of rows){const key=`${r.backend}|${r.model}`;const old=map.get(key);if(!old||String(r.recordedAt||'')>=String(old.recordedAt||''))map.set(key,r)}return [...map.values()];
}
export function createModelBroker({data,gatewayRoot}){
 const ledger=path.join(data,'model-broker-runtime.ndjson');
 async function record(row={}){const clean={at:new Date().toISOString(),model:clamp(row.model,180),backend:clamp(row.backend,40),mode:clamp(row.mode,40),ok:!!row.ok,latencyMs:Number(row.latencyMs)||null,error:row.ok?'':clamp(row.error,240),requestId:clamp(row.requestId,128)};await fsp.appendFile(ledger,JSON.stringify(clean)+'\n',{mode:0o600});return clean}
 async function runtimeRows(limit=1500){let raw='';try{raw=await fsp.readFile(ledger,'utf8')}catch{}const out=[];for(const line of raw.trim().split(/\n/).reverse()){if(!line)continue;try{out.push(JSON.parse(line));if(out.length>=limit)break}catch{}}return out}
 async function status(health={}){
  const [bench,events]=await Promise.all([loadBenchmarks(gatewayRoot),runtimeRows()]);const configured=Array.isArray(health.allowedModels)?health.allowedModels:[];
  const keys=new Map();for(const model of configured){for(const backend of ['ollama','mlx'])keys.set(`${backend}|${model}`,{model,backend})}for(const b of bench)keys.set(`${b.backend}|${b.model}`,{model:b.model,backend:b.backend});for(const e of events)if(e.model&&e.backend)keys.set(`${e.backend}|${e.model}`,{model:e.model,backend:e.backend});
  const profiles=[];for(const base of keys.values()){
   const ev=events.filter(e=>e.model===base.model&&e.backend===base.backend),ok=ev.filter(e=>e.ok),lat=ok.map(e=>Number(e.latencyMs)).filter(Number.isFinite),bm=bench.find(b=>b.model===base.model&&b.backend===base.backend)||null;
   const profile={...base,capabilities:capabilities(base.model),configured:configured.includes(base.model),runtime:{calls:ev.length,successes:ok.length,failures:ev.length-ok.length,successRate:ev.length?ok.length/ev.length:null,meanLatencyMs:avg(lat),p95LatencyMs:percentile(lat,.95),lastSeen:ev[0]?.at||null},benchmark:bm};profile.routing=routingScore(profile);profiles.push(profile);
  }
  const candidates=profiles.filter(p=>p.configured && (p.runtime.successRate==null||p.runtime.successRate>=.5));
  candidates.sort((a,b)=>{if(!!b.routing?.qualityMeasured!==!!a.routing?.qualityMeasured)return b.routing?.qualityMeasured?1:-1;if((b.routing?.score??-1e9)!==(a.routing?.score??-1e9))return (b.routing?.score??-1e9)-(a.routing?.score??-1e9);return (a.runtime.meanLatencyMs??a.benchmark?.medianLatencyMs??1e12)-(b.runtime.meanLatencyMs??b.benchmark?.medianLatencyMs??1e12)});
  const best=candidates[0]||null;
  return {profiles,benchmarks:bench.length,runtimeEvents:events.length,recommendation:best?{model:best.model,backend:best.backend,reason:best.benchmark?'transparent measured quality/reliability/latency score':'runtime/configured profile; quality unmeasured for this exact model'}:null,scoringSchema:'project-brain.model-routing-score/1',note:'Quality points are awarded only for exact measured backend/model benchmark pairs. Runtime success means the Gateway returned a response, not that the answer was correct. Routing score is transparent and does not turn unmeasured quality into a synthetic estimate.'};
 }
 async function select(health={},options={}){
  const capability=clamp(options.capability||'chat',80),preferredBackend=clamp(options.backend||'',40);
  const snapshot=await status(health);let candidates=snapshot.profiles.filter(p=>p.configured&&p.capabilities.includes(capability)&&(p.runtime.successRate==null||p.runtime.successRate>=.5));
  if(preferredBackend)candidates=candidates.filter(p=>p.backend===preferredBackend);
  if(!candidates.length)return {ok:false,capability,preferredBackend,reason:'no configured model profile satisfies capability/runtime constraints',snapshot};
  candidates.sort((a,b)=>{if(!!b.routing?.qualityMeasured!==!!a.routing?.qualityMeasured)return b.routing?.qualityMeasured?1:-1;if((b.routing?.score??-1e9)!==(a.routing?.score??-1e9))return (b.routing?.score??-1e9)-(a.routing?.score??-1e9);return (a.runtime.meanLatencyMs??a.benchmark?.medianLatencyMs??1e12)-(b.runtime.meanLatencyMs??b.benchmark?.medianLatencyMs??1e12)});
  const best=candidates[0];return {ok:true,capability,model:best.model,backend:best.backend,reason:best.benchmark?'transparent exact benchmark + reliability + latency score':'runtime/configured profile; exact quality unmeasured',profile:best};
 }
 return {record,status,select,runtimeRows};
}
