import {loadGraph} from '../node-load.mjs';const M=loadGraph().meta;
function pca(P){const n=P.length,m=[0,1,2].map(k=>P.reduce((s,p)=>s+p[k],0)/n),C=[[0,0,0],[0,0,0],[0,0,0]];
 for(const p of P)for(let a=0;a<3;a++)for(let b=0;b<3;b++)C[a][b]+=(p[a]-m[a])*(p[b]-m[b])/n;
 const vecs=[],vals=[];let A=C.map(r=>r.slice());for(let k=0;k<3;k++){let v=[1,0.3,0.2];for(let it=0;it<200;it++){const w=[0,1,2].map(a=>A[a][0]*v[0]+A[a][1]*v[1]+A[a][2]*v[2]);const nn=Math.hypot(...w);v=w.map(x=>x/nn)}
  const lam=[0,1,2].reduce((s,a)=>s+v[a]*(A[a][0]*v[0]+A[a][1]*v[1]+A[a][2]*v[2]),0);vecs.push(v);vals.push(lam);for(let a=0;a<3;a++)for(let b=0;b<3;b++)A[a][b]-=lam*v[a]*v[b]}
 return {m,vecs,vals}}
const corr=(x,y)=>{const n=x.length,mx=x.reduce((a,b)=>a+b)/n,my=y.reduce((a,b)=>a+b)/n;let s=0,sx=0,sy=0;for(let i=0;i<n;i++){s+=(x[i]-mx)*(y[i]-my);sx+=(x[i]-mx)**2;sy+=(y[i]-my)**2}return s/Math.sqrt(sx*sy)};
for(const S of ['L','R']){const P=M.photoPos.filter((p,k)=>p&&M.photoSide[k]===S);const r=pca(P);
 console.log(S,P.length,'дисперсии',r.vals.map(v=>v.toFixed(0)).join(' '),'оси',r.vecs.map(v=>v.map(x=>x.toFixed(2)).join(',')).join(' | '),'corr(y,z)',corr(P.map(p=>p[1]),P.map(p=>p[2])).toFixed(2))}
