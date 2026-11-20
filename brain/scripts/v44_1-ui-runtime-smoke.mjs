import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const ui=await fs.readFile(path.join(ROOT,'ui.js'),'utf8');
const start=ui.indexOf('function updateMetrics(x){');
const end=ui.indexOf('\nfunction eventLabel',start);
assert.ok(start>=0&&end>start,'updateMetrics source found');
const src=ui.slice(start,end);
const context={
 console,
 $:()=>null,
 setText:()=>null,
 setHTML:()=>null,
 setWidth:()=>null,
 skillRow:()=>null,
 statusClass:()=> 'neutral',
 policyModeLabel:m=>String(m||'train'),
 pct:v=>v==null?'—':`${v}%`,
 signedPct:v=>v==null?'—':`${v>=0?'+':''}${v}%`,
 esc:s=>String(s??''),
 proofSummary:()=>({state:'МУХА УЧИТСЯ · НУЖНА ПРОВЕРКА',detail:'fixture',cls:'neutral'}),
 current:null,
 policyMode:'train',
 learningTrend:()=>({ready:false,state:'insufficient',label:'LIVE TREND',detail:'fixture'})
};
vm.createContext(context);
vm.runInContext(src,context);
assert.doesNotThrow(()=>context.updateMetrics({
 mode:'neon-lines',policyMode:'train',actions:[{label:'move'}],
 state:{outcomes:1,decisions:1,rewardEma:.1,last:{action:0,reason:'FlyBrain'},history:[]},
 metrics:{performance:10,success:20,skill:3,training:1,trainingSteps:4,contexts:1,revisit:0,exploration:100,confidence:1}
}),'updateMetrics must tolerate a compact DOM with optional metrics removed');
console.log('v51 UI runtime null-DOM regression: PASS');
