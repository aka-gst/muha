import {loadGraph} from '../node-load.mjs';import {Brain} from '../core.mjs';
const g=loadGraph();const M=g.meta;const T=i=>M.types[M.typeIdx[i]];
const b=new Brain(g,{gain:8,theta:0.2,norm:true});const eyeL=M.groups.photo.filter((i,k)=>M.photoSide[k]==='L');
for(const i of eyeL)b.setExt(i,1.5);b.run(20);for(const i of eyeL)b.setExt(i,0);b.run(60);
const cnt={};for(let i=0;i<g.n;i++)if(b.r[i]>0.05){const t=T(i);cnt[t]=(cnt[t]||0)+1}
console.log(b.activeCount(),Object.entries(cnt).sort((a,c)=>c[1]-a[1]).slice(0,25).map(x=>x.join(':')).join(' '));
// без стимула вообще: зажигается ли сам?
const b2=new Brain(g,{gain:8,theta:0.2,norm:true});for(let i=0;i<g.n;i++)b2.mark(i);b2.run(40);console.log('без стимула',b2.activeCount());
