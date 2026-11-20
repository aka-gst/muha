import {loadGraph} from '../node-load.mjs';import {Brain} from '../core.mjs';
const g=loadGraph();const M=g.meta;const S=i=>M.sides[M.sideIdx[i]],T=i=>M.types[M.typeIdx[i]];
const LC=s=>M.groups.lc.filter(i=>S(i)===s),DN=s=>M.groups.descending.filter(i=>S(i)===s);
for(const eye of ['L','R']){const b=new Brain(g);const ph=M.groups.photo.filter((i,k)=>M.photoSide[k]===eye&&M.photoPos[k]);
  for(const i of ph)b.setExt(i,1.5);b.run(20);
  // по типам: сколько ламины/медуллы активно по сторонам
  const byS={L:0,R:0,'':0};for(let i=0;i<g.n;i++)if(b.r[i]>0.05&&!M.groups.photo.includes(i))byS[S(i)]=(byS[S(i)]||0)+1;
  console.log('глаз',eye,'фоторец',ph.length,'активно по сторонам',JSON.stringify(byS),'LC L/R',b.sum(LC('L')).toFixed(1),b.sum(LC('R')).toFixed(1),'DN L/R',b.sum(DN('L')).toFixed(2),b.sum(DN('R')).toFixed(2));
  // выход фоторецепторов: средняя сумма синапсов ≥5 и типы партнёров
  let out=0;const pt={};for(const i of ph){for(let e=g.off[i];e<g.off[i+1];e++){out+=g.w[e];const t=T(g.tg[e])+S(g.tg[e]);pt[t]=(pt[t]||0)+g.w[e]}}
  console.log('  синапсов на фоторецептор',(out/ph.length).toFixed(0),Object.entries(pt).sort((a,c)=>c[1]-a[1]).slice(0,8).map(x=>x.join(':')).join(' '));
}
