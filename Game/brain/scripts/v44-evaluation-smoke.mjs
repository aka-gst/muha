import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createEvaluationArena} from './evaluation-arena.mjs';
const tmp=await fsp.mkdtemp(path.join(os.tmpdir(),'v44-eval-')),file=path.join(tmp,'episodes.ndjson');
const rows=[];
for(const session of ['zero-a','zero-b'])for(let i=0;i<25;i++)rows.push({build:'44.1.0-one-flybrain-ui-hotfix',brainEngine:'flybrain-dqn-local/1',policyVersion:44,evaluationMode:'zero',serverSession:session,clientSession:'c',pageId:'p',episode:i,score:i%3,lines:0,turns:30,invalidMoves:0});
for(const session of ['learn-a','learn-b'])for(let i=0;i<25;i++)rows.push({build:'44.1.0-one-flybrain-ui-hotfix',brainEngine:'flybrain-dqn-local/1',policyVersion:44,evaluationMode:'learned',serverSession:session,clientSession:'c',pageId:'p',episode:i,score:12+i%4,lines:2,turns:30,invalidMoves:0});
await fsp.writeFile(file,rows.map(x=>JSON.stringify(x)).join('\n')+'\n');
try{const a=createEvaluationArena({liveFile:file});const s=await a.status();assert.equal(s.zero.games,50);assert.equal(s.learned.games,50);assert.equal(s.restartReplicated,true);assert.equal(s.evidenceState,'supported');assert.equal(s.baseline,null);console.log('V44 EVALUATION OK · ZERO vs LEARNED · 50+50 · two sessions');}finally{await fsp.rm(tmp,{recursive:true,force:true})}
