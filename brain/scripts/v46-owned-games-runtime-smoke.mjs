import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
function fakeCtx(){return {createLinearGradient(){return {addColorStop(){}}},fillRect(){},strokeRect(){},clearRect(){},beginPath(){},closePath(){},moveTo(){},lineTo(){},stroke(){},fill(){},arc(){},ellipse(){},save(){},restore(){},translate(){},rotate(){},fillText(){},set fillStyle(v){},set strokeStyle(v){},set lineWidth(v){},set font(v){}}}
function fakeEl(){return {textContent:'',innerHTML:'',className:'',classList:{add(){},remove(){},toggle(){}},addEventListener(){},focus(){},getBoundingClientRect(){return {width:900,height:600}}}}
function run(code,selectors={}){const ctx=fakeCtx(),canvas={...fakeEl(),width:900,height:600,getContext(){return ctx}};const document={querySelector(sel){if(selectors[sel])return selectors[sel];if(sel==='#chart'||sel==='#view')return canvas;return fakeEl()}};const sandbox={window:{},document,console,Math,Date,devicePixelRatio:1,innerWidth:900,innerHeight:600,performance,URLSearchParams,addEventListener(){},requestAnimationFrame(){return 1},setTimeout,clearTimeout};sandbox.window=sandbox;vm.createContext(sandbox);new vm.Script(code,{filename:'owned-runtime.js'}).runInContext(sandbox);return sandbox}
{
 const code=await fsp.readFile(path.join(ROOT,'games/trade/game.js'),'utf8'),s=run(code),g=s.FlyBoxGame;assert.equal(g.mode,'trade');assert.equal(g.actions.length,4);const start=await g.start();assert.equal(start.realMoney,false);const a=await g.observe();const r=await g.act(1);const b=await g.observe();const out=await g.evaluate(a,1,b,r);assert.ok(Number.isFinite(out.reward));assert.ok(b.step>a.step);assert.notEqual(b.price,a.price);assert.doesNotMatch(code,/futurePrice|recommend\s*\(|solver|MaleCNS|CNSProxy/i);
}
{
 const code=await fsp.readFile(path.join(ROOT,'games/hexapod/app.js'),'utf8'),s=run(code),g=s.FlyBoxGame;assert.equal(g.mode,'hexapod');assert.equal(g.actions.length,5);await g.start();const a=await g.observe();const r=await g.act(0);const b=await g.observe();const out=await g.evaluate(a,0,b,r);assert.ok(Number.isFinite(out.reward));assert.notDeepEqual(b.features,a.features);assert.doesNotMatch(code,/recommend\s*\(|solver|MaleCNS|CNSProxy/i);
}
console.log('V46 OWNED RUNTIME PASS · paper trading has real equity transition · Spider Arena state changes · no hidden policy');
