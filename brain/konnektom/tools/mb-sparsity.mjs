import {loadGraph} from '../node-load.mjs';import {buildMB,MBFly} from '../mb.mjs';import {makeTetNose,CHANNELS} from '../games/tetcolor-nose.mjs';
const g=loadGraph();const mb=buildMB(g);console.log('схема',JSON.stringify(mb.counts));
const fly=new MBFly(mb,{channels:CHANNELS});const game=makeTetNose();
const cos=(a,b)=>{let s=0,x=0,y=0;for(let i=0;i<a.length;i++){s+=a[i]*b[i];x+=a[i]*a[i];y+=b[i]*b[i]}return s/Math.sqrt(x*y+1e-12)};
const codes=[];const sameMove=[];let active=[],natural=[];
for(let seed=1;seed<=5;seed++){game.reset(seed);for(let m=0;m<15;m++){const c=game.candidates();if(!c.length)break;
  const cs=c.map(x=>fly.code(x.channels).slice());cs.forEach(a=>active.push(a.filter(v=>v>0).length/a.length));
  // без APL: KC с ≥2 активными PN-входами
  {const chs=c[0].channels,cnt=new Uint16Array(mb.nKC);for(const ch of chs)for(const s of [0,1]){const ed=mb.pnEdges.get(fly.nose[s][ch]);const seen=new Set();for(let q=0;q<ed.length;q+=2)if(!seen.has(ed[q])){seen.add(ed[q]);cnt[ed[q]]++}}natural.push(cnt.filter(v=>v>=2).length/mb.nKC)}
  for(let i=1;i<cs.length;i++)sameMove.push(cos(cs[0],cs[i]));codes.push(cs[0]);game.pick(Math.floor(c.length/2))}}
const cross=[];for(let i=0;i<codes.length;i++)for(let j=i+1;j<codes.length;j++)cross.push(cos(codes[i],codes[j]));
const st=a=>{const s=[...a].sort((x,y)=>x-y);return `ср ${(a.reduce((x,y)=>x+y,0)/a.length).toFixed(3)} медиана ${s[s.length>>1].toFixed(3)} [${s[0].toFixed(2)}…${s[s.length-1].toFixed(2)}] n=${a.length}`};
console.log('доля активных KC (верхние 10%):',st(active));console.log('без APL, KC с ≥2 входами:',st(natural));
console.log('косинус: варианты одного хода',st(sameMove));console.log('косинус: разные позиции',st(cross));
const t0=performance.now();let k=0;game.reset(9);for(let m=0;m<30;m++){const c=game.candidates();if(!c.length)break;for(const x of c){fly.value(fly.code(x.channels));k++}game.pick(0)}console.log('мс на запах',((performance.now()-t0)/k).toFixed(3));
