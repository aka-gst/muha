// Project Brain v37 — Jev provider abstraction.
// Canonical internal contract follows TypeSafe System One: choice | score | noul.
// Direct provider uses the official TypeSafe API. Legacy Vercel AI Gateway remains optional fallback.
const DIRECT_URL='https://api.typesafe.ai/v1/systemone';
const MODELS_URL='https://api.typesafe.ai/v1/models';
const LEGACY_GATEWAY_URL='https://ai-gateway.vercel.sh/v1/evaluate';
const DIRECT_MODEL_DEFAULT='jev-latest';
const LEGACY_MODEL='typesafe-ai/jev';
const MODEL_RE=/^[A-Za-z0-9._:/-]{1,96}$/;
const clamp=(v,n=500)=>String(v??'').slice(0,n);

export function normalizeQuestionMap(questions={},target='direct'){
 const out={};
 for(const [key,value] of Object.entries(questions||{})){
  if(!value||typeof value!=='object')continue;
  const q={...value};
  // Brain's canonical type is noul. The old Vercel evaluate adapter used boolean.
  if(target==='direct'&&q.type==='boolean')q.type='noul';
  if(target==='legacy-gateway'&&q.type==='noul')q.type='boolean';
  if(!['choice','score',target==='direct'?'noul':'boolean'].includes(q.type))throw new Error(`Unsupported Jev question type: ${q.type}`);
  out[key]=q;
 }
 return out;
}

export function answerProbability(answer={}){
 const direct=Number(answer?.noul),legacy=Number(answer?.probability);
 if(Number.isFinite(direct))return Math.max(0,Math.min(1,direct));
 if(Number.isFinite(legacy))return Math.max(0,Math.min(1,legacy));
 return 0;
}

export function normalizeAnswers(data={}){
 const source=data?.answers&&typeof data.answers==='object'?data.answers:{};const out={};
 for(const [key,value] of Object.entries(source)){
  if(!value||typeof value!=='object'){out[key]=value;continue}
  const row={...value};
  if(row.type==='noul'||Number.isFinite(Number(row.noul)))row.probability=answerProbability(row);
  out[key]=row;
 }
 return out;
}

function safeModel(raw,fallback){const s=String(raw||fallback).trim();return MODEL_RE.test(s)?s:fallback}
function providerConfig(env={}){
 const disabled=env.FLYBOX_DISABLE_JEV==='1';
 const directKey=clamp(env.TYPESAFE_API_KEY,4000).trim();
 const legacyKey=clamp(env.AI_GATEWAY_API_KEY,4000).trim();
 if(disabled)return {kind:'disabled',configured:false,key:'',model:DIRECT_MODEL_DEFAULT};
 if(directKey)return {kind:'typesafe-direct',configured:true,key:directKey,model:safeModel(env.TYPESAFE_JEV_MODEL,DIRECT_MODEL_DEFAULT)};
 if(legacyKey)return {kind:'vercel-gateway',configured:true,key:legacyKey,model:LEGACY_MODEL};
 return {kind:'none',configured:false,key:'',model:DIRECT_MODEL_DEFAULT};
}

async function fetchWithTimeout(fetchImpl,url,options,timeoutMs){const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),timeoutMs);try{return await fetchImpl(url,{...options,signal:ctrl.signal,cache:'no-store'})}finally{clearTimeout(timer)}}

export function createJevProvider({env=process.env,fetchImpl=globalThis.fetch,directUrl=DIRECT_URL,modelsUrl=MODELS_URL,legacyGatewayUrl=LEGACY_GATEWAY_URL}={}){
 let gate={status:'not-configured',reason:'',blockedUntil:0,lastErrorAt:null,lastOkAt:null,requiresCard:false,lastProvider:null,lastLatencyMs:null};
 const config=()=>providerConfig(env);
 const configured=()=>config().configured;
 const status=()=>{const c=config();let s=gate.status;if(!c.configured)s=c.kind==='disabled'?'disabled':'not-configured';else if(!gate.lastOkAt&&['not-configured','disabled'].includes(s))s='configured-unverified';return {configured:c.configured,provider:c.kind,model:c.model,status:s,reason:gate.reason,blockedUntil:gate.blockedUntil,lastErrorAt:gate.lastErrorAt,lastOkAt:gate.lastOkAt,lastLatencyMs:gate.lastLatencyMs,requiresCard:gate.requiresCard,direct:c.kind==='typesafe-direct'};};
 const canCall=()=>{const s=status();return s.configured&&s.status!=='disabled'&&Number(s.blockedUntil||0)<=Date.now()};
 function block(kind,reason,ms=300000,requiresCard=false){gate={...gate,status:kind,reason:clamp(reason),blockedUntil:Date.now()+Math.max(60000,Number(ms)||0),lastErrorAt:new Date().toISOString(),requiresCard:!!requiresCard}}
 function markOk(provider,latencyMs){gate={...gate,status:'ready',reason:'',blockedUntil:0,lastOkAt:new Date().toISOString(),requiresCard:false,lastProvider:provider,lastLatencyMs:Math.max(0,Math.round(Number(latencyMs)||0))}}
 async function request({state,questions,model}={},timeoutMs=6500){
  const c=config();if(!c.configured)throw Object.assign(new Error('Jev provider is not configured'),{code:'JEV_NOT_CONFIGURED'});if(gate.blockedUntil>Date.now())throw Object.assign(new Error(gate.reason||'Jev provider is temporarily blocked'),{code:'JEV_BLOCKED'});
  const started=Date.now(),direct=c.kind==='typesafe-direct',target=direct?'direct':'legacy-gateway';
  const payload={model:safeModel(model,c.model),state,questions:normalizeQuestionMap(questions,target)};
  const url=direct?directUrl:legacyGatewayUrl;
  let response,raw='';
  try{response=await fetchWithTimeout(fetchImpl,url,{method:'POST',headers:{authorization:`Bearer ${c.key}`,'content-type':'application/json','accept':'application/json'},body:JSON.stringify(payload)},timeoutMs);raw=await response.text()}
  catch(e){block('network-error',String(e?.message||e),120000,false);throw e}
  if(!response.ok){
   const safe=`HTTP ${response.status}`;
   if(!direct&&response.status===403&&/customer_verification_required|valid credit card/i.test(raw))block('verification-required','Vercel AI Gateway requires account verification before Jev can run.',6*60*60*1000,true);
   else if(response.status===401||response.status===403)block('auth-error',safe,30*60*1000,false);
   else if(response.status===429)block('rate-limited',safe,5*60*1000,false);
   else block('provider-error',safe,120000,false);
   throw Object.assign(new Error(`Jev ${safe}`),{status:response.status});
  }
  let data;try{data=JSON.parse(raw)}catch{block('provider-error','Invalid JSON response',120000,false);throw new Error('Jev returned invalid JSON')}
  const latencyMs=Date.now()-started;markOk(c.kind,latencyMs);
  return {provider:'jev',providerKind:c.kind,model:payload.model,httpStatus:response.status,requestId:clamp(response.headers?.get?.('x-request-id')||response.headers?.get?.('request-id')||'',128),latencyMs,data:{...data,answers:normalizeAnswers(data)},rawShape:direct?'typesafe-systemone':'vercel-evaluate'};
 }
 async function probe(timeoutMs=4000){
  const c=config();if(!c.configured)return {ok:false,...status()};
  if(c.kind!=='typesafe-direct')return {ok:canCall(),...status(),note:'Legacy gateway has no zero-cost model-list probe in this build; first decision verifies it.'};
  const started=Date.now();let r,raw='';try{r=await fetchWithTimeout(fetchImpl,modelsUrl,{method:'GET',headers:{authorization:`Bearer ${c.key}`,'accept':'application/json'}},timeoutMs);raw=await r.text()}catch(e){block('network-error',String(e?.message||e),120000,false);return {ok:false,...status()}}
  if(!r.ok){if(r.status===401||r.status===403)block('auth-error',`HTTP ${r.status}`,30*60*1000,false);else block('provider-error',`HTTP ${r.status}`,120000,false);return {ok:false,httpStatus:r.status,...status()}}
  let data={};try{data=JSON.parse(raw)}catch{}const names=Array.isArray(data)?data.map(x=>x?.name||x).filter(Boolean):Array.isArray(data?.models)?data.models.map(x=>x?.name||x).filter(Boolean):Array.isArray(data?.data)?data.data.map(x=>x?.name||x?.id).filter(Boolean):[];markOk(c.kind,Date.now()-started);return {ok:true,...status(),availableModels:names.slice(0,100)};
 }
 return {configured,status,canCall,request,probe,answerProbability};
}
