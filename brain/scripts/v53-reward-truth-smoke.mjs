// v53: the reward a game gives must depend on what the Fly did. Two bugs made
// learning impossible: Odor Conditioning returned null from act() (always +1),
// and Flight counted «…центра ворот» / «без checkpoint» as a passed gate.
import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const ctx2d=new Proxy({},{get:(t,k)=>k==='createRadialGradient'||k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});
const el={getContext:()=>ctx2d,getBoundingClientRect:()=>({width:100,height:100}),innerHTML:'',textContent:''};
const sandbox={document:{querySelector:()=>el},addEventListener(){},requestAnimationFrame(){},devicePixelRatio:1,performance:{now:()=>0},Math,console};
sandbox.window=sandbox;vm.createContext(sandbox);
vm.runInContext(await fsp.readFile(path.join(ROOT,'games/conditioning/game.js'),'utf8'),sandbox);
const g=sandbox.FlyBoxGame;let plus=0,minus=0;
for(let i=0;i<40;i++){const o=await g.observe();const a=o.features[0]===1?1:0;const r=await g.act(a);assert.ok(r&&typeof r.wasPunished==='boolean','act() must return the trial result');const e=await g.evaluate(o,a,await g.observe(),r);e.reward>0?plus++:minus++}
assert.equal(minus,0,'always choosing the safe odor is never punished');
let bad=0;for(let i=0;i<40;i++){const o=await g.observe();const a=o.features[0]===1?0:1;const r=await g.act(a);const e=await g.evaluate(o,a,await g.observe(),r);if(e.reward<0)bad++}
assert.equal(bad,40,'choosing the punished odor is punished every time');
const ctl=await fsp.readFile(path.join(ROOT,'core/controller.js'),'utf8');
assert.doesNotMatch(ctl,/gate=\/ворот/,'«ворот» alone must not count as a passed gate');
assert.match(ctl,/gate=result\?\.success===true/);
console.log('V53 REWARD TRUTH SMOKE OK · conditioning punishes the wrong odor · flight gate = real gate');
