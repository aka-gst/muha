// Сетчатка: каждому фоторецептору с координатой — сторона глаза, азимут и элевация.
// Координата фоторецептора = средняя по его постсинаптическим партнёрам (ламина), см. tools/build-bundle.mjs.
// Внутри глаза: ранг по z (меньше z = вперёд, сверено: антенная доля z≈123, чашечка ГТ z≈271) → азимут,
// ранг по y (меньше y = выше) → элевация. Правый глаз видит от −15° (чуть за середину) до +160°, левый зеркально.
// Ограничение: ориентация осей внутри глаза — по рангу координат, с атласом колонок не сверена.
export function buildRetina(meta){
  const P=meta.groups.photo,out={idx:[],side:[],az:[],el:[]};
  for(const S of ['L','R']){
    const ks=[];P.forEach((i,k)=>{if(meta.photoSide[k]===S&&meta.photoPos[k])ks.push(k)});
    const rank=(arr)=>{const o=arr.map((v,j)=>[v,j]).sort((a,b)=>a[0]-b[0]),r=new Float32Array(arr.length);o.forEach(([,j],q)=>r[j]=q/(arr.length-1));return r};
    const u=rank(ks.map(k=>meta.photoPos[k][2])),v=rank(ks.map(k=>meta.photoPos[k][1]));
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
