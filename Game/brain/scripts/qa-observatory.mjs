// v38 QA Observatory: one factual snapshot across decision, execution, model, game and evidence planes.
// It reports blockers; it never converts a configured integration into a verified one.
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
const safe=fn=>Promise.resolve().then(fn).catch(e=>({ok:false,error:String(e?.message||e)}));
export function createQaObservatory({data,getJevMetrics,getGateway,getBroker,getLava,getKnowledge,getWorkflow,getSkills,getNeon,getEvaluation,getGitHub,getCore}){
 const file=path.join(data,'qa-observatory.ndjson');
 async function current(){
  const [jev,gateway,broker,lava,knowledge,workflow,skills,neon,evaluation,github,core]=await Promise.all([
   safe(getJevMetrics),safe(getGateway),safe(getBroker),safe(getLava),safe(getKnowledge),safe(getWorkflow),safe(getSkills),safe(getNeon),safe(getEvaluation),safe(getGitHub),safe(getCore)
  ]);
  const blockers=[];
  const add=(severity,plane,code,message)=>blockers.push({severity,plane,code,message});
  if(core?.ok===false)add('critical','core','core-platform-offline','AGO/EIE/CapaTrail core platform is unavailable.');
  if(knowledge?.ok===false||knowledge?.integrity==='broken')add('critical','evidence','knowledge-integrity','Knowledge Vault integrity is broken.');
  if(workflow?.integrity===false||workflow?.ledger?.ok===false) add('critical','qa','qa-ledger-integrity','QA evidence ledger integrity is broken.');
  if(jev?.status?.configured===false||jev?.configured===false)add('warning','decision','jev-fallback','Jev direct provider is not configured; routing can fall back locally.');
  if(gateway?.gateway?.online===false)add('warning','model','gateway-offline','Local Agent Gateway is offline.');
  if(lava?.online===false)add('warning','execution','lava-not-live',lava?.configured?'Lava driver configured but not observed online.':'Lava automatic driver is not configured; manual bridge only.');
  if(github?.writeConfirmed===false)add('warning','code','github-write-unconfirmed','GitHub write path is not confirmed; evidence verification can still be read-only.');
  if(evaluation?.evidenceState&&evaluation.evidenceState!=='supported')add('info','game','neon-evaluation-'+evaluation.evidenceState,evaluation.conclusion||'Neon Lines evaluation not yet sufficient.');
  const status=blockers.some(x=>x.severity==='critical')?'blocked':blockers.some(x=>x.severity==='warning')?'degraded':'ready';
  return {schema:'project-brain.qa-observatory/2',at:new Date().toISOString(),status,blockers,planes:{core,decision:jev,model:{gateway,broker},execution:lava,evidence:{knowledge,workflow},skills,game:{live:neon,evaluation},code:{github}}};
 }
 async function snapshot(){const c=await current();const bare={id:crypto.randomUUID(),...c},hash=digest(JSON.stringify(bare));const row={...bare,hash};await fsp.appendFile(file,JSON.stringify(row)+'\n',{mode:0o600});return row}
 async function history(limit=20){let raw='';try{raw=await fsp.readFile(file,'utf8')}catch{}const rows=[];for(const line of raw.split(/\n/).reverse()){if(!line.trim())continue;try{rows.push(JSON.parse(line));if(rows.length>=Math.max(1,Math.min(100,Number(limit)||20)))break}catch{}}return rows}
 return {current,snapshot,history};
}
