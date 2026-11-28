// Пул для облака: N зёрен на игру → счёт обученной мухи на каждом (judge/muha-sim.mjs — тот же мозг и выбор,
// что у живой мухи на странице). Плюс копии судьи. Кладёт в <папка pb_hooks облака>/muha/:
//   zerna.json   {versiya, hodov, lines:[[зерно,муха]…], tetcolor:[…]}
//   sud-lines.cjs, sud-tetcolor.cjs, MANIFEST.json (sha256 и коммит muha — сверка «копия = исходник»)
// Запуск: node Game/judge/sobrat-zerna.mjs ~/dev/_services/igry-oblako/.claude/worktrees/muha/Game/pb_hooks [N=400]
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {execSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {flyGame,FLY_MOVES} from './muha-sim.mjs';
const HERE=path.dirname(fileURLToPath(import.meta.url)),ROOT=path.join(HERE,'..');
const [hooks,N='400']=process.argv.slice(2);if(!hooks||!fs.existsSync(hooks)){console.error('нужна папка pb_hooks облака');process.exit(1)}
const OUT=path.join(hooks,'muha');fs.mkdirSync(OUT,{recursive:true});
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const ISTOCHNIKI=['judge/lines.cjs','judge/tetcolor.cjs','judge/muha-sim.mjs','web/muha/duel-core.mjs','web/muha/mb-data.json','web/muha/mb-fly.mjs','web/muha/mb-noses.mjs','web/muha/neon-env.mjs','web/muha/sensors-v2.mjs','web/muha/tet-env.mjs','web/muha/tet-sim.mjs'];
const versiya=crypto.createHash('sha256').update(ISTOCHNIKI.map(f=>sha(path.join(ROOT,f))).join('')).digest('hex').slice(0,16);
const seen=new Set(),zerno=()=>{for(;;){const z=crypto.randomBytes(4).readUInt32BE(0)%4000000000;if(!seen.has(z)){seen.add(z);return z}}};
const out={versiya,hodov:FLY_MOVES,lines:[],tetcolor:[]};
for(const g of ['lines','tetcolor']){const t0=Date.now();for(let i=0;i<+N;i++){const z=zerno();out[g].push([z,flyGame(g,'obuchennaya',z).score])}
  const s=out[g].map(x=>x[1]).sort((a,b)=>a-b);console.log(g,'зёрен',out[g].length,'медиана мухи',s[s.length>>1],'разброс',s[0],'…',s[s.length-1],Math.round((Date.now()-t0)/1000)+' с')}
fs.writeFileSync(path.join(OUT,'zerna.json'),JSON.stringify(out));
fs.copyFileSync(path.join(HERE,'lines.cjs'),path.join(OUT,'sud-lines.cjs'));fs.copyFileSync(path.join(HERE,'tetcolor.cjs'),path.join(OUT,'sud-tetcolor.cjs'));
let kommit='';try{kommit=execSync('git rev-parse --short HEAD',{cwd:ROOT}).toString().trim()+(execSync('git status --porcelain judge web/muha',{cwd:ROOT}).toString().trim()?'+правки':'')}catch{}
fs.writeFileSync(path.join(OUT,'MANIFEST.json'),JSON.stringify({istochnik:'aka-gst/muha judge/',kommit,versiya,fayly:{'sud-lines.cjs':sha(path.join(OUT,'sud-lines.cjs')),'sud-tetcolor.cjs':sha(path.join(OUT,'sud-tetcolor.cjs')),'zerna.json':sha(path.join(OUT,'zerna.json'))}},null,1));
console.log('версия',versiya,'коммит',kommit,'→',OUT);
