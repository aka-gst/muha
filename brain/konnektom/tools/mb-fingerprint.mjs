import {loadGraph} from '../node-load.mjs';import {buildMB,MBFly,playMB} from '../mb.mjs';// полный хеш всех байтов (hashArr из core берёт каждый 7-й байт и пропустил поломку 21.11)
const hashArr=a=>{const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let h=2166136261>>>0;for(let i=0;i<u.length;i++)h=Math.imul(h^u[i],16777619);return (h>>>0).toString(16)};
import {makeTetNose,CHANNELS as CT} from '../games/tetcolor-nose.mjs';import {makeLinesNose,CHANNELS as CL} from '../games/lines-nose.mjs';
const mb=buildMB(loadGraph());const out=[];
for(const [mk,ch] of [[makeTetNose,CT],[makeLinesNose,CL]]){const f=new MBFly(mb,{channels:ch,seed:7});const g=mk();const sc=[];for(let s=1;s<=3;s++)sc.push(playMB(g,f,10000+s,{train:true}).score);const c=f.code(g.candidates?.()[0]?.channels||[]);out.push(sc.join(',')+' '+hashArr(f.w))}
console.log(out.join(' | '));
