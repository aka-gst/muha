// Калибровка А (21.11): одна и та же процедура для настоящего и КАЖДОГО перемешанного графа.
// Свободных параметров 2: усиление оптической доли gOL и остального мозга gCB (θ=0.2, нормировка входа — как раньше).
// Без игры и без награды. Критерий:
//  (1) безопасность — каждый глаз целиком 20 тактов: активно <5% (без фоторецепторов), KC <10%; снят 30 тактов: активно <0.5%;
//  (2) чувствительность — тёмный шар 10° (r=5°) неподвижно в каждой точке азимута −75…+75 шаг 15° (11 точек), 20 тактов:
//      суммарная активность всех DN > 0.1 в КАЖДОЙ точке.
// Выбор: из прошедших — наименьшее gOL+gCB (наименее возбудимый), при равенстве меньший gCB. Не прошёл никто — null.
import {Brain} from './core.mjs';import {buildRetina,renderDisks} from './retina.mjs';
export const GRID_OL=[4,4.5,5,5.5,6,8,10,12],GRID_CB=[4,6,8,10,12,16];
export const AZ=[-75,-60,-45,-30,-15,0,15,30,45,60,75];
export function checkParams(g,classGain,ret=buildRetina(g.meta),gInh=1){
  const M=g.meta,b=new Brain(g,{classGain,gInh}),n=g.n,photo=new Set(M.groups.photo),info={};
  const act=()=>{let c=0;for(let i=0;i<n;i++)if(b.r[i]>0.05&&!photo.has(i))c++;return c/n};
  for(const eye of ['L','R']){b.reset();for(let j=0;j<ret.n;j++)if(ret.side[j]===eye)b.setExt(ret.idx[j],1.5);b.run(20);
    const on=act(),kc=M.groups.kc.filter(i=>b.r[i]>0.05).length/M.groups.kc.length;
    for(let j=0;j<ret.n;j++)b.setExt(ret.idx[j],0);b.run(30);const off=act();info['eye'+eye]={on,kc,off};
    if(!(on<0.05&&kc<0.10&&off<0.005))return {ok:false,why:'безопасность '+eye,info}}
  const buf=new Float32Array(ret.n),dn=[];
  for(const az of AZ){b.reset();renderDisks(ret,[{az,el:0,r:5,dark:1}],buf);for(let j=0;j<ret.n;j++)if(buf[j]>0)b.setExt(ret.idx[j],buf[j]*1.5);b.run(20);
    const s=b.sum(M.groups.descending);dn.push(+s.toFixed(3));if(!(s>0.1))return {ok:false,why:'чувствительность '+az+'°',info:{...info,dn}}}
  return {ok:true,info:{...info,dn}};
}
export function calibrateGraph(g,log=()=>{}){
  const ret=buildRetina(g.meta),cands=[];for(const a of GRID_OL)for(const c of GRID_CB)cands.push([a,c]);
  cands.sort((x,y)=>(x[0]+x[1])-(y[0]+y[1])||x[1]-y[1]);const tried=[];
  for(const cg of cands){const r=checkParams(g,cg,ret);tried.push({cg,ok:r.ok,why:r.why});log(cg.join('/'),r.ok?'ГОДЕН':r.why);if(r.ok)return {classGain:cg,info:r.info,tried}}
  return {classGain:null,tried};
}
