import {loadGraph} from '../node-load.mjs';import {Brain} from '../core.mjs';
const g=loadGraph();const M=g.meta;const T=i=>M.types[M.typeIdx[i]],S=i=>M.sides[M.sideIdx[i]];
const b=new Brain(g,{gain:+process.argv[2]||0.03,theta:+process.argv[3]||0.5});
const eyeL=M.groups.photo.filter((i,k)=>M.photoSide[k]==='L');
const half=eyeL.filter((i)=>M.photoPos[M.groups.photo.indexOf(i)][2]<200);
for(const i of eyeL)b.setExt(i,1.5);
for(let s=1;s<=40;s++){b.step();if(s%10==0)console.log(s,b.activeCount())}
const dn=M.groups.descending.filter(i=>b.r[i]>0.05).sort((a,c)=>b.r[c]-b.r[a]);
console.log('активных DN',dn.length,dn.slice(0,25).map(i=>T(i)+S(i)+':'+b.r[i].toFixed(2)).join(' '));
// топ входов в первый DN
const top=dn[0];const inc=[];for(let j=0;j<g.n;j++){if(b.r[j]<0.05)continue;for(let e=g.off[j];e<g.off[j+1];e++)if(g.tg[e]===top)inc.push([T(j)+S(j),g.w[e]*g.sign[j],b.r[j].toFixed(2)])}
console.log('входы',T(top),inc.sort((a,c)=>Math.abs(c[1])-Math.abs(a[1])).slice(0,10));
// типы самых активных клеток
const cnt={};for(let i=0;i<g.n;i++)if(b.r[i]>0.05){const t=T(i);cnt[t]=(cnt[t]||0)+1}
console.log(Object.entries(cnt).sort((a,c)=>c[1]-a[1]).slice(0,30).map(x=>x.join(':')).join(' '));
