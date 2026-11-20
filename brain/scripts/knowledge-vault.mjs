// v36 Knowledge Vault: only verified outcomes/failures become durable project memory.
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
export function createKnowledgeVault({data}){
 const file=path.join(data,'knowledge-vault.ndjson');let lock=Promise.resolve();
 async function readAll(){let raw='';try{raw=await fsp.readFile(file,'utf8')}catch{}const rows=[];let prev=null,ok=true,error='';for(const line of raw.split(/\n/)){if(!line.trim())continue;try{const row=JSON.parse(line),{hash,...base}=row;if(row.previousHash!==prev||hash!==digest(JSON.stringify(base))){ok=false;error=`hash-chain mismatch at ${rows.length+1}`;break}rows.push(row);prev=hash}catch{ok=false;error=`malformed entry at ${rows.length+1}`;break}}return {rows,ok,error,head:prev}}
 async function record(task,outcome,evidence={}){if(!task?.id||!['verified-success','failed'].includes(outcome))return null;const run=lock.then(async()=>{const h=await readAll();if(!h.ok)throw Error(`Knowledge Vault integrity failed: ${h.error}`);const dupe=[...h.rows].reverse().find(x=>x.taskId===task.id&&x.outcome===outcome);if(dupe)return dupe;const bare={id:crypto.randomUUID(),at:new Date().toISOString(),kind:'task-outcome',project:task.project||'unknown',taskId:task.id,decisionId:task.decisionId||null,provider:task.provider||'unknown',executor:task.executor||'unknown',outcome,verification:task.verification||'unverified',task:String(task.text||'').slice(0,4000),evidence,previousHash:h.head};const row={...bare,hash:digest(JSON.stringify(bare))};await fsp.appendFile(file,JSON.stringify(row)+'\n',{mode:0o600});return row});lock=run.catch(()=>{});return run}
 async function status(limit=30){const h=await readAll();return {schema:'project-brain.knowledge-vault/1',ok:h.ok,integrity:h.ok?'verified':'broken',error:h.error||'',count:h.rows.length,head:h.head,entries:h.rows.slice(-Math.max(1,Math.min(100,Number(limit)||30))).reverse().map(x=>({id:x.id,at:x.at,project:x.project,taskId:x.taskId,decisionId:x.decisionId,outcome:x.outcome,verification:x.verification,executor:x.executor,task:x.task,hash:x.hash}))}}
 return {record,status,readAll};
}
