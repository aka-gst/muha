// Калибровка gain/θ БЕЗ игры. Критерий (записан до прогона):
// глаз L затемнён 20 шагов → активно <5% клеток, KC <10%; затем стимул снят 30 шагов → активно <0.5% (не самоподдерживается);
// и сигнал доходит: LC левых > 0 и DN > 0. Из прошедших — наибольший gain (самый «живой»).
import {loadGraph} from '../node-load.mjs';import {Brain} from '../core.mjs';
const g=loadGraph();const M=g.meta;const S=i=>M.sides[M.sideIdx[i]];
const eyeL=M.groups.photo.filter((i,k)=>M.photoSide[k]==='L');
const LCL=M.groups.lc.filter(i=>S(i)==='L'),LCR=M.groups.lc.filter(i=>S(i)==='R');
const DN=M.groups.descending,DNL=DN.filter(i=>S(i)==='L'),DNR=DN.filter(i=>S(i)==='R');
const kcActive=b=>M.groups.kc.filter(i=>b.r[i]>0.05).length/M.groups.kc.length;
const KAPPA=+(process.argv[3]||0);const NORM=process.argv[2]!=='raw';const GAINS=NORM?[4,6,8,12,16]:[0.004,0.007,0.01,0.014,0.02],THETAS=NORM?[0.2,0.5]:[0.5,1];
for(const theta of THETAS)for(const gain of GAINS){
  const b=new Brain(g,{gain,theta,norm:NORM,kappa:KAPPA});for(const i of eyeL)b.setExt(i,1.5);
  b.run(20);const on=b.activeCount()/g.n,kc=kcActive(b),lc=[b.sum(LCL),b.sum(LCR)],dn=[b.sum(DNL),b.sum(DNR)],dnN=DN.filter(i=>b.r[i]>0.05).length;
  for(const i of eyeL)b.setExt(i,0);b.run(30);const off=b.activeCount()/g.n;
  const ok=on<0.05&&kc<0.10&&off<0.005&&lc[0]>0&&dnN>0;
  console.log(`θ=${theta} g=${gain}: акт ${(on*100).toFixed(2)}% KC ${(kc*100).toFixed(1)}% после ${(off*100).toFixed(3)}% LC L/R ${lc.map(x=>x.toFixed(2))} DN акт ${dnN} L/R ${dn.map(x=>x.toFixed(2))} ${ok?'ГОДЕН':''}`);
}
