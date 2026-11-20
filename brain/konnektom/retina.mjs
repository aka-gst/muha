// Сетчатка: каждому фоторецептору с координатой — сторона глаза, азимут и элевация.
// Координата фоторецептора = средняя по его постсинаптическим партнёрам (ламина), см. tools/build-bundle.mjs.
// Внутри глаза: ранг по z (меньше z = вперёд, сверено: антенная доля z≈123, чашечка ГТ z≈271) → азимут,
// ранг по y (меньше y = выше) → элевация. Правый глаз видит от −15° (чуть за середину) до +160°, левый зеркально.
// Ограничение: ориентация осей внутри глаза — по рангу координат, с атласом колонок не сверена.
// v2 (21.11, вариант А): внутри глаза — главные оси облака точек (лист ламины изогнут, сырые z/y давали кривую,
// а не заполненное поле: под шаром 10° сбоку 1–9 фоторецепторов, спереди 53–109). PC1 (≈y) → элевация (меньше y = выше),
// PC2 (вдоль листа) → азимут (ранг внутри полосы элевации), знак: меньше z = вперёд. PC3 (толщина/кривизна) отброшена. Каждая ось — по рангу.
function pca3(P){const n=P.length,m=[0,1,2].map(k=>P.reduce((s,p)=>s+p[k],0)/n),A=[[0,0,0],[0,0,0],[0,0,0]];
  for(const p of P)for(let a=0;a<3;a++)for(let b=0;b<3;b++)A[a][b]+=(p[a]-m[a])*(p[b]-m[b])/n;const vecs=[];
  for(let k=0;k<2;k++){let v=[0.3,1,0.2];for(let it=0;it<300;it++){const w=[0,1,2].map(a=>A[a][0]*v[0]+A[a][1]*v[1]+A[a][2]*v[2]),nn=Math.hypot(...w);v=w.map(x=>x/nn)}
    const lam=[0,1,2].reduce((s,a)=>s+v[a]*(A[a][0]*v[0]+A[a][1]*v[1]+A[a][2]*v[2]),0);vecs.push(v);for(let a=0;a<3;a++)for(let b=0;b<3;b++)A[a][b]-=lam*v[a]*v[b]}
  return {m,vecs}}
export function buildRetina(meta){
  const P=meta.groups.photo,out={idx:[],side:[],az:[],el:[]};
  const rank=(arr)=>{const o=arr.map((v,j)=>[v,j]).sort((a,b)=>a[0]-b[0]),r=new Float32Array(arr.length);o.forEach(([,j],q)=>r[j]=q/(arr.length-1));return r};
  for(const S of ['L','R']){
    const ks=[];P.forEach((i,k)=>{if(meta.photoSide[k]===S&&meta.photoPos[k])ks.push(k)});
    const pts=ks.map(k=>meta.photoPos[k]),{m,vecs}=pca3(pts),proj=(p,v)=>(p[0]-m[0])*v[0]+(p[1]-m[1])*v[1]+(p[2]-m[2])*v[2];
    let [e1,a1]=vecs;if(e1[1]<0)e1=e1.map(x=>-x);if(a1[2]>0)a1=a1.map(x=>-x); // e1: вниз (+y); a1: вперёд (−z)
    const v=rank(pts.map(p=>proj(p,e1))),ua=pts.map(p=>-proj(p,a1)),u=new Float32Array(pts.length);
    // азимут ранжируется ВНУТРИ полосы элевации (20 полос): поле заполняется равномерно, порядок сохраняется
    const B=20,bands=Array.from({length:B},()=>[]);v.forEach((x,j)=>bands[Math.min(B-1,Math.floor(x*B))].push(j));
    for(const bj of bands){const r=rank(bj.map(j=>ua[j]));bj.forEach((j,q)=>u[j]=bj.length>1?r[q]:0.5)}   // u=0 — самый передний
    ks.forEach((k,j)=>{const az=-15+u[j]*175;out.idx.push(P[k]);out.side.push(S);out.az.push(S==='R'?az:-az);out.el.push(60-v[j]*120)});
  }
  out.n=out.idx.length;out.az=Float32Array.from(out.az);out.el=Float32Array.from(out.el);
  return out;
}
// Затемнение на каждом фоторецепторе от набора тёмных дисков {az,el,r} (градусы), мягкий край 3°.
export function renderDisks(ret,disks,out=new Float32Array(ret.n)){
  out.fill(0);
  for(const d of disks)for(let j=0;j<ret.n;j++){
    const da=ret.az[j]-d.az,de=ret.el[j]-d.el,dist=Math.sqrt(da*da+de*de),x=(d.r+3-dist)/3;
    if(x>0){const v=Math.min(1,x)*(d.dark??1);if(v>out[j])out[j]=v}}
  return out;
}
