import fs from 'fs';import {loadGraph} from '../node-load.mjs';import {buildMB,MBFly,playMB} from '../mb.mjs';const GAME=process.env.GAME||'tet';const mod=GAME==='lines'?await import('../games/lines-nose.mjs'):await import('../games/tetcolor-nose.mjs');const CHANNELS=mod.CHANNELS;import {hashArr} from '../core.mjs';
const NTR=+(process.env.NTR||1000),NEV=+(process.env.NEV||100);const g=loadGraph();const game=GAME==='lines'?mod.makeLinesNose():mod.makeTetNose();const out={at:new Date().toISOString(),NTR,NEV};
const t0=Date.now();const log=(...a)=>{console.log(`[${((Date.now()-t0)/1000).toFixed(0)}с]`,...a)};
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,sd=a=>{const m=mean(a);return Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-1))};
function evalFly(fly,opt={}){const sc=[];for(let s=1;s<=NEV;s++)sc.push(playMB(game,fly,s,opt).score);return {mean:+mean(sc).toFixed(2),sd:+sd(sc).toFixed(2),se:+(sd(sc)/Math.sqrt(NEV)).toFixed(2)}}
function train(fly,label){const curve=[];let acc=[];for(let s=1;s<=NTR;s++){acc.push(playMB(game,fly,10000+s,{train:true}).score);if(s%100===0){curve.push(+mean(acc).toFixed(1));log(label,'партий',s,'ср. очки за сотню',mean(acc).toFixed(1));acc=[]}}return curve}
const save=()=>fs.writeFileSync('reports-k/mb-'+GAME+'-partial.json',JSON.stringify(out,null,1));
const mbReal=buildMB(g);
out.random=evalFly(new MBFly(mbReal,{channels:CHANNELS,seed:7}),{random:true});log('случайные',JSON.stringify(out.random));
const naive=new MBFly(mbReal,{channels:CHANNELS,seed:7});out.naive=evalFly(naive);log('наивная',JSON.stringify(out.naive));save();
// дофамин отключён: 50 партий обучения, хеш весов до/после
const blk=new MBFly(mbReal,{channels:CHANNELS,seed:7});blk.block=true;const h0=hashArr(blk.w);for(let s=1;s<=50;s++)playMB(game,blk,10000+s,{train:true});out.dopamineBlocked={hashBefore:h0,hashAfter:hashArr(blk.w),same:h0===hashArr(blk.w)};log('дофамин выкл',JSON.stringify(out.dopamineBlocked));
const fly=new MBFly(mbReal,{channels:CHANNELS,seed:7});out.curveReal=train(fly,'настоящая');out.trained=evalFly(fly);log('обученная',JSON.stringify(out.trained));save();
const wTrained=fly.w.slice();
fly.rewireNose(555);out.noseRewired=evalFly(fly);log('нос перепаян',JSON.stringify(out.noseRewired));
fly.nose=new MBFly(mbReal,{channels:CHANNELS}).nose;fly.w=wTrained.slice();fly.shuffleLearned(777);out.learnedShuffled=evalFly(fly);log('выученное перемешано',JSON.stringify(out.learnedShuffled));save();
const mbSh=buildMB(g,{shufflePNKC:4242});const flyS=new MBFly(mbSh,{channels:CHANNELS,seed:7});out.naiveShufPNKC=evalFly(flyS);log('перемеш. PN→KC наивная',JSON.stringify(out.naiveShufPNKC));
out.curveShuf=train(flyS,'перемеш. PN→KC');out.trainedShufPNKC=evalFly(flyS);log('перемеш. PN→KC обученная',JSON.stringify(out.trainedShufPNKC));
fs.writeFileSync(`reports-k/mb-${GAME}-${out.at.replace(/[:.]/g,'-')}.json`,JSON.stringify(out,null,1));log('ГОТОВО');
