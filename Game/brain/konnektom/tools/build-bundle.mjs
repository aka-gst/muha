// Собирает урезанный знаковый коннектом MaleCNS v1.0 для ядра «мозг мухи».
// Источник: MaleCNS v1.0 — HHMI Janelia FlyEM / Cambridge LMB / Google, CC-BY 4.0.
// Вход: папка с malecns-neurons.json.gz и malecns-edges-csr.bin.gz (выпуск Jahongir-Toshtemirov/fly-in-a-tetris v1.0.0),
// путь — в переменной MALECNS: MALECNS=/путь/к/malecns node tools/build-bundle.mjs
// Выход: bundle/konnektom-5.bin.gz (CSR, связи ≥5 синапсов) + bundle/konnektom-5.json.gz (нейроны и группы).
import fs from 'fs'; import zlib from 'zlib'; import path from 'path';
const SRC=process.env.MALECNS;if(!SRC){console.error('Укажи папку с данными MaleCNS: MALECNS=/путь/к/malecns node tools/build-bundle.mjs');process.exit(2)}
const OUT=path.join(path.dirname(new URL(import.meta.url).pathname),'..','bundle');
const MIN_SYN=Number(process.env.MIN_SYN||5);
fs.mkdirSync(OUT,{recursive:true});
const d=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SRC,'malecns-neurons.json.gz'))).toString());
const b=zlib.gunzipSync(fs.readFileSync(path.join(SRC,'malecns-edges-csr.bin.gz')));
const ab=b.buffer.slice(b.byteOffset,b.byteOffset+b.length),dv=new DataView(ab);
if(dv.getUint32(0,true)!==0x4d434e53)throw new Error('не MaleCNS CSR');
const n=dv.getUint32(8,true),m=dv.getUint32(12,true);
const off=new Uint32Array(ab,16,n+1),tg=new Uint32Array(ab,16+(n+1)*4,m),w=new Uint16Array(ab,16+(n+1)*4+m*4,m);
const type=i=>d.types[d.typeIdx[i]],side=i=>d.sides[d.sideIdx[i]]||'',sc=i=>d.superclasses[d.scIdx[i]]||'',role=i=>d.roles[d.roleIdx[i]];
// ---- знак медиатора ----
// ACh +1; ГАМК −1; глутамат −1 (GluCl, как Shiu et al. 2024); гистамин −1 (фоторецепторы → ламина);
// дофамин/серотонин/октопамин 0 в быстрой динамике (модуляторы); неизвестно/неясно/пусто +1 (априори ACh — 66% известных).
// Поправки по биологии, не по данным: KC — ACh (в наборе предсказано «dopamine», это ошибка классификатора);
// фоторецепторы R1–R8 — гистамин (в наборе у 78% «unclear»).
const SIGN={acetylcholine:1,gaba:-1,glutamate:-1,histamine:-1,dopamine:0,serotonin:0,octopamine:0,'':1,unknown:1,unclear:1};
const sign=new Int8Array(n),ntFix={kc:0,photo:0};
const isKC=i=>/^KC/.test(type(i)),isPhoto=i=>/^R[1-8]/.test(type(i));
for(let i=0;i<n;i++){let nt=d.nts[d.ntIdx[i]];if(isKC(i)){nt='acetylcholine';ntFix.kc++}else if(isPhoto(i)){nt='histamine';ntFix.photo++}sign[i]=SIGN[nt]??1}
// ---- урезанный CSR ----
let mm=0;for(let e=0;e<m;e++)if(w[e]>=MIN_SYN)mm++;
const off2=new Uint32Array(n+1),tg2=new Uint32Array(mm),w2=new Uint16Array(mm);
let k=0;for(let i=0;i<n;i++){off2[i]=k;for(let e=off[i];e<off[i+1];e++)if(w[e]>=MIN_SYN){tg2[k]=tg[e];w2[k]=w[e];k++}}off2[n]=k;
// ---- группы ----
const groups={photo:[],descending:[],motor:[],kc:[],mbon:[],pam:[],ppl1:[],lc:[],dnSteer:[]};
for(let i=0;i<n;i++){const t=type(i);
 if(isPhoto(i))groups.photo.push(i);
 if(sc(i).startsWith('descending_neuron'))groups.descending.push(i);
 if(role(i)==='motor')groups.motor.push(i);
 if(isKC(i))groups.kc.push(i);
 if(/^MBON/.test(t))groups.mbon.push(i);
 if(/^PAM/.test(t))groups.pam.push(i);
 if(/^PPL1/.test(t))groups.ppl1.push(i);
 if(/^(LC4|LPLC2|LPLC1|LC6|LC16)$/.test(t))groups.lc.push(i);
 if(/^DNa0[12]$/.test(t))groups.dnSteer.push(i);}
// ---- ретинотопия фоторецепторов: координаты и сторона по постсинаптическим партнёрам с координатами (полный граф) ----
const hasC=i=>d.hasCoord[i]&&(d.pos[i*3]||d.pos[i*3+1]||d.pos[i*3+2]);
const photoPos=[],photoSide=[];let nopos=0;
for(const i of groups.photo){let sx=0,sy=0,sz=0,sw=0,L=0,R=0;
 const visit=(j,wt)=>{if(hasC(j)){sx+=d.pos[j*3]*wt;sy+=d.pos[j*3+1]*wt;sz+=d.pos[j*3+2]*wt;sw+=wt}const s=side(j);if(s==='L')L+=wt;else if(s==='R')R+=wt};
 for(let e=off[i];e<off[i+1];e++)visit(tg[e],w[e]);
 if(sw===0)for(let e=off[i];e<off[i+1];e++){const j=tg[e];for(let f=off[j];f<off[j+1];f++)visit(tg[f],w[e]*w[f]/100)}
 if(sw===0){nopos++;photoPos.push(null)}else photoPos.push([+(sx/sw).toFixed(2),+(sy/sw).toFixed(2),+(sz/sw).toFixed(2)]);
 photoSide.push(L>R*1.5?'L':R>L*1.5?'R':'');}
// ---- ось «вперёд»: антенная доля (ORN/uPN) против чашечки грибовидного тела (KC) ----
const mean=(ix)=>{let s=[0,0,0],c=0;for(const i of ix)if(hasC(i)){s[0]+=d.pos[i*3];s[1]+=d.pos[i*3+1];s[2]+=d.pos[i*3+2];c++}return s.map(v=>v/c)};
const al=[];for(let i=0;i<n;i++)if(/^ORN_/.test(type(i))||/_[ail]?l?PN$/.test(type(i)))al.push(i);
const front=mean(al),back=mean(groups.kc);
const neurons={n,minSyn:MIN_SYN,m:mm,license:'MaleCNS v1.0 — HHMI Janelia FlyEM / Cambridge LMB / Google, CC-BY 4.0',
 ntFix,signNote:'ACh+, GABA−, Glu−, His−, DA/5HT/OA 0, unknown +; KC→ACh, R1–R8→His',
 types:d.types,typeIdx:Array.from(d.typeIdx),sides:d.sides,sideIdx:Array.from(d.sideIdx),groups,
 photoPos,photoSide,anterior:{front,back,alCount:al.length},
 pos:{},
 // класс клетки для глобальных усилений: 0 — оптическая доля (ol_*, visual_*), 1 — остальное
 cls:Array.from({length:n},(_,i)=>/^(ol_|visual_)/.test(sc(i))?0:1)};
for(const g of ['descending','mbon','lc','dnSteer'])for(const i of groups[g])if(hasC(i))neurons.pos[i]=[d.pos[i*3],d.pos[i*3+1],d.pos[i*3+2]];
const head=new Uint32Array([0x4b4f4e35,1,n,mm]);
const bin=Buffer.concat([Buffer.from(head.buffer),Buffer.from(off2.buffer),Buffer.from(tg2.buffer),Buffer.from(w2.buffer),Buffer.from(sign.buffer)]);
fs.writeFileSync(path.join(OUT,`konnektom-${MIN_SYN}.bin.gz`),zlib.gzipSync(bin,{level:9}));
fs.writeFileSync(path.join(OUT,`konnektom-${MIN_SYN}.json.gz`),zlib.gzipSync(JSON.stringify(neurons)));
const cnt=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v.length]));
console.log(JSON.stringify({n,m,mm,ntFix,groups:cnt(groups),photoNoPos:nopos,photoSides:photoSide.reduce((a,s)=>(a[s||'?']=(a[s||'?']||0)+1,a),{}),front,back,alCount:al.length}));
