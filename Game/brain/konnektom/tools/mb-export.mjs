// Выгрузка для браузера: web/muha/mb-data.json — схема грибовидного тела (MaleCNS) + обученные веса + числа доказательства.
// Веса получаются тем же обучением, что в отчётах (seed 7, зёрна 10001…, lr .05, γ .95, ε .05), и сверяются проверкой.
import fs from 'fs';import {loadGraph} from '../node-load.mjs';import {buildMB,MBFly,playMB,toData} from '../mb.mjs';import {wToB64} from '../../../web/muha/mb-fly.mjs';
import {makeTetNose,makeLinesNose,TET,LINES} from '../../../web/muha/mb-noses.mjs';
const mb=buildMB(loadGraph());const t0=Date.now();const log=(...a)=>console.log(`[${((Date.now()-t0)/1000).toFixed(0)}с]`,...a);
const rep={tetcolor:JSON.parse(fs.readFileSync(fs.readdirSync('reports-k').filter(f=>/^mb-tet-20.*json$/.test(f)).sort().map(f=>'reports-k/'+f).pop())),
           lines:JSON.parse(fs.readFileSync(fs.readdirSync('reports-k').filter(f=>/^mb-lines-20.*json$/.test(f)).sort().map(f=>'reports-k/'+f).pop()))};
const out={source:'MaleCNS v1.0 — HHMI Janelia FlyEM / Cambridge LMB / Google, CC BY 4.0',scheme:'по 20fly8 (dtecx, MIT)',made:new Date().toISOString(),circuit:toData(mb),games:{}};
for(const [id,mk,N,ntr,nev] of [['tetcolor',makeTetNose,TET,500,100],['lines',makeLinesNose,LINES,200,50]]){
  const g=mk(),f=new MBFly(mb,{channels:N.channels,seed:7});for(let s=1;s<=ntr;s++)playMB(g,f,10000+s,{train:true});
  const sc=[];for(let s=1;s<=nev;s++)sc.push(playMB(g,f,s).score);const mean=+(sc.reduce((a,b)=>a+b,0)/nev).toFixed(2),R=rep[id];
  log(id,'проверка',mean,'в отчёте',R.trained.mean,mean===R.trained.mean?'СОВПАЛО':'НЕ СОВПАЛО');if(mean!==R.trained.mean)process.exitCode=1;
  out.games[id]={channels:N.channels,trainGames:ntr,weights:wToB64(f.w),proof:{evalGames:nev,cap:300,random:R.random,naive:R.naive,trained:R.trained,noseRewired:R.noseRewired,learnedShuffled:R.learnedShuffled,dopamineBlocked:R.dopamineBlocked,shufPNKCnaive:R.naiveShufPNKC,shufPNKCtrained:R.trainedShufPNKC,curveReal:R.curveReal,curveShuf:R.curveShuf,date:R.at}};
}
fs.writeFileSync('../../web/muha/mb-data.json',JSON.stringify(out));log('записано',(fs.statSync('../../web/muha/mb-data.json').size/1024).toFixed(0),'КБ');
