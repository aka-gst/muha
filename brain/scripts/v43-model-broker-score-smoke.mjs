import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createModelBroker} from './model-broker.mjs';
const tmp=await fsp.mkdtemp(path.join(os.tmpdir(),'brain-v43-broker-'));
try{
 const data=path.join(tmp,'data'),gw=path.join(tmp,'gateway'),bench=path.join(gw,'evaluations','benchmarks');await fsp.mkdir(data,{recursive:true});await fsp.mkdir(bench,{recursive:true});
 await fsp.writeFile(path.join(bench,'measured.json'),JSON.stringify({id:'fixture',recorded_at:'2026-10-01',model:'measured-model',provider:'ollama',runs:10,passed:9,pass_rate:.9,mean_score:.8,latency_ms:{median:1000,p95:1500}}));
 const b=createModelBroker({data,gatewayRoot:gw});
 const st=await b.status({allowedModels:['measured-model','unmeasured-model']});assert.equal(st.scoringSchema,'project-brain.model-routing-score/1');
 const measured=st.profiles.find(x=>x.model==='measured-model'&&x.backend==='ollama');assert.equal(measured.routing.qualityMeasured,true);assert.equal(measured.routing.quality,.8);assert.ok(measured.routing.score>0);
 const unmeasured=st.profiles.find(x=>x.model==='unmeasured-model'&&x.backend==='ollama');assert.equal(unmeasured.routing.qualityMeasured,false);assert.equal(unmeasured.routing.quality,null);
 const pick=await b.select({allowedModels:['measured-model','unmeasured-model']},{capability:'chat',backend:'ollama'});assert.equal(pick.model,'measured-model');
 console.log('V43 MODEL BROKER SCORE PASS · measured quality/reliability/latency score; unmeasured quality remains null');
}finally{await fsp.rm(tmp,{recursive:true,force:true})}
