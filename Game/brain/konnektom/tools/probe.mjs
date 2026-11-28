// Диагностика (не игра): засветить затемнением один глаз и посмотреть, куда доходит активность.
import {loadGraph} from '../node-load.mjs';import {Brain} from '../core.mjs';
const g=loadGraph();const M=g.meta;
const gain=Number(process.argv[2]||0.03),theta=Number(process.argv[3]||0.5);
const b=new Brain(g,{gain,theta});
const eyeL=M.groups.photo.filter((i,k)=>M.photoSide[k]==='L'),eyeR=M.groups.photo.filter((i,k)=>M.photoSide[k]==='R');
const side=i=>M.sides[M.typeIdx?M.sideIdx[i]:0];
const DN=M.groups.descending,DNL=DN.filter(i=>side(i)==='L'),DNR=DN.filter(i=>side(i)==='R');
const LCL=M.groups.lc.filter(i=>side(i)==='L'),LCR=M.groups.lc.filter(i=>side(i)==='R');
// половина глаза: передняя часть по z
const half=(eye)=>{const ks=eye.map(i=>M.photoPos[M.groups.photo.indexOf(i)][2]);const med=[...ks].sort((a,b)=>a-b)[ks.length>>1];return eye.filter((i,k)=>ks[k]<med)};
for(const i of half(eyeL))b.setExt(i,1.5);
const t0=performance.now();
for(let s=1;s<=16;s++){const k=b.step();if(s%2==0)console.log(`шаг ${s}: изменилось ${k}, активно ${b.activeCount()}, LC L/R ${b.sum(LCL).toFixed(2)}/${b.sum(LCR).toFixed(2)}, DN L/R ${b.sum(DNL).toFixed(2)}/${b.sum(DNR).toFixed(2)}, DNa01/02 ${M.groups.dnSteer.map(i=>side(i)+b.r[i].toFixed(2)).join(' ')}`)}
console.log('мс на шаг',((performance.now()-t0)/16).toFixed(1),'распространений',b.stats.props);
