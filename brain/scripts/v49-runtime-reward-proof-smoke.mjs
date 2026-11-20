import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const src=fs.readFileSync(path.join(ROOT,'external-adapter.js'),'utf8');
function load(auto={},withButton=false){
 const events=[];let clicked=0,token='';const body={innerText:'',focus(){},dispatchEvent(){}};const button={textContent:'JUMP',id:'jumpBtn',getBoundingClientRect(){return {width:80,height:24}},getAttribute(){return ''},setAttribute(k,v){if(k==='data-flybox-action-id')token=v},click(){clicked++}};const document={currentScript:{src:'http://127.0.0.1/external-adapter.js?mode=ext-test&profile=generic'},body,activeElement:body,querySelectorAll(sel){if(withButton&&String(sel).includes('button'))return[button];return[]},querySelector(sel){if(withButton&&token&&String(sel).includes(token))return button;return null},dispatchEvent(){}};
 const localStorage={length:0,key(){return null},getItem(){return null}};
 const parent={__FlyBoxReceiveTelemetry:e=>events.push(e),postMessage(){}};
 const sandbox={URL,Math,Number,String,Object,Array,Set,Promise,Date,RegExp,JSON,console,crypto:{randomUUID:()=> 'test-id'},location:{href:'http://127.0.0.1/game',origin:'http://127.0.0.1',reload(){}},document,localStorage,parent,KeyboardEvent:function(){},MouseEvent:function(){}};sandbox.window=sandbox;sandbox.__FlyBoxAutoProfile=auto;
 vm.createContext(sandbox);vm.runInContext(src,sandbox,{filename:'external-adapter.js'});return {game:sandbox.FlyBoxGame,events,getClicked:()=>clicked};
}
{
 const {game}=load({learningReady:true,policyRisk:false,keys:[{id:'left',code:'ArrowLeft',key:'ArrowLeft',label:'left'}],metrics:[{kind:'score'}]});
 const noProof=await game.evaluate({metrics:{score:0},features:[0]},0,{metrics:{score:0},features:[.1],terminal:false},{},{id:'a'});assert.equal(noProof.reward,0);assert.equal(noProof.details.rewardObserved,false);assert.equal(game.shouldLearn({result:noProof}),false);
 const proof=await game.evaluate({metrics:{score:0},features:[0]},0,{metrics:{score:10},features:[.2],terminal:false},{},{id:'b'});assert.equal(proof.details.rewardObserved,true);assert.ok(proof.reward>0);assert.equal(game.shouldLearn({result:proof}),true);
 const after=await game.evaluate({metrics:{score:10},features:[.2]},0,{metrics:{score:10},features:[.25],terminal:false},{},{id:'c'});assert.equal(after.details.rewardObserved,true);assert.equal(game.shouldLearn({result:after}),true);
}
{
 const {game}=load({learningReady:true,policyRisk:true,keys:[{id:'left',code:'ArrowLeft',key:'ArrowLeft',label:'left'}],metrics:[{kind:'score'}]});
 const proof=await game.evaluate({metrics:{score:0},features:[0]},0,{metrics:{score:10},features:[.2],terminal:false},{},{id:'risk'});assert.equal(proof.details.rewardObserved,true);assert.equal(game.shouldLearn({result:proof}),false,'policy risk must block training even with reward proof');
}

{
 const {game,getClicked}=load({learningReady:false,policyRisk:false},true);const actions=await game.getActions();const click=actions.find(a=>a.kind==='click');assert.ok(click,'DOM button must become a FlyBrain action');const i=actions.indexOf(click),r=await game.act(i,{selectedAction:click,id:'click'});assert.equal(r.applied,true);assert.equal(getClicked(),1);
}
console.log('V49 RUNTIME REWARD PROOF SMOKE OK · static score hint alone cannot train; policy risk blocks training');
