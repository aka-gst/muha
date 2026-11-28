import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
function fakeCanvas(){const listeners={};const ctx={clearRect(){},fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},save(){},restore(){},translate(){},closePath(){},fill(){},fillText(){},set fillStyle(v){},set strokeStyle(v){},set lineWidth(v){},set font(v){}};return {width:300,height:600,getContext(){return ctx},addEventListener(t,fn){listeners[t]=fn},focus(){},_listeners:listeners}}
function fakeEl(){return {textContent:'',classList:{add(){},remove(){},toggle(){}},addEventListener(){},focus(){}}}
function runScript(code,selectors){const window={listeners:{},addEventListener(t,fn){this.listeners[t]=fn}};const document={querySelector(sel){return selectors[sel]||fakeEl()}};const context={window,document,console,performance,Math,Date,setTimeout,clearTimeout,requestAnimationFrame(){return 1}};vm.createContext(context);new vm.Script(code,{filename:'owned-game.js'}).runInContext(context);return context}
{
 const canvas=fakeCanvas(),els={'#game':canvas,'#score':fakeEl(),'#lines':fakeEl(),'#pieces':fakeEl(),'#level':fakeEl(),'#policy':fakeEl(),'#over':fakeEl()};
 const code=await fsp.readFile(path.join(ROOT,'games/brain/game.js'),'utf8');const ctx=runScript(code,els),g=ctx.window.FlyBoxGame;
 assert.equal(g.mode,'brain');assert.equal(g.learningRevision,45);assert.equal(g.actions.length,5);assert.match(g.version,/owned-tetris/);const start=await g.start();assert.equal(start.autopilot,false);const before=await g.observe();assert.match(before.summary,/автопилот OFF/);const r=await g.act(3);const after=await g.observe();assert.equal(r.applied,true);assert.ok(after.pieces>=before.pieces+1,'hard drop must lock a real piece');g.setPolicyMode('zero');assert.match(els['#policy'].textContent,/ЧИСТЫЙ НОЛЬ/);
}
{
 const html=await fsp.readFile(path.join(ROOT,'games/surf/index.html'),'utf8');const code=html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];assert.ok(code,'flight inline module missing');const canvas=fakeCanvas();canvas.width=1100;canvas.height=620;const els={'#c':canvas,'#stats':fakeEl(),'#policy':fakeEl()};const ctx=runScript(code,els),g=ctx.window.FlyBoxGame;assert.equal(g.mode,'surf');assert.equal(g.learningRevision,45);assert.equal(g.actions.length,4);const before=await g.observe();const r=await g.act(2);const after=await g.observe();assert.equal(r.applied,true);assert.notDeepEqual(after.features,before.features,'arrow action must change observable flight state');g.setPolicyMode('zero');assert.match(els['#policy'].textContent,/ZERO/i);
}
console.log('V45 OWNED GAMES OK · Tetris no autoplay · Flight real arrows · revision 45');
