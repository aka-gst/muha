// Уровни обученности (Сергей 27.11: «обученная доступна сразу с тремя режимами сложности-обученности»).
// Одна и та же муха (зерно 7, тот же нос, то же обучение, что в brain/konnektom/tools/mb-export.mjs: партии 10001…, lr .05, γ .95, ε .05),
// снимки весов после N партий обучения. Сила каждого снимка — медиана очков поединка (FLY_MOVES ходов, решение duel-core, как у живой
// мухи и судьи) на одних и тех же 200 зёрнах 960000…960199. Последний снимок сверяется с весами, что сейчас в mb-data.json.
// Запуск: node tools/urovni-obuchennosti.mjs <igra> <N1,N2,…>   → JSON в stdout, веса снимков — в /Users/gst/dev/trash/muha-urovni/
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const {MBFly,playMB,fromData,wToB64,wFromB64}=await import(path.join(ROOT,'web/muha/mb-fly.mjs'));
const N=await import(path.join(ROOT,'web/muha/mb-noses.mjs'));
const sim=await import(path.join(ROOT,'judge/muha-sim.mjs'));
const D=JSON.parse(fs.readFileSync(path.join(ROOT,'web/muha/mb-data.json'),'utf8'));
const [igra,spisok]=process.argv.slice(2);const tochki=spisok.split(',').map(Number).sort((a,b)=>a-b);
const mb=fromData(D.circuit),NOS=igra==='tetcolor'?N.TET:N.LINES,mk=igra==='tetcolor'?N.makeTetNose:N.makeLinesNose;
const g=mk(),f=new MBFly(mb,{channels:NOS.channels,seed:7});
const sila=w=>{const v=[];for(let s=960000;s<960200;s++)v.push(sim.flyGame(igra,{w},s).score);v.sort((a,b)=>a-b);return {median:v[100],q1:v[50],q3:v[150]}};
const OUT='/Users/gst/dev/trash/muha-urovni';fs.mkdirSync(OUT,{recursive:true});const res=[];let sygrano=0;
for(const n of tochki){while(sygrano<n){sygrano++;playMB(g,f,10000+sygrano,{train:true})}
  const w=f.w.slice();fs.writeFileSync(`${OUT}/${igra}-${n}.b64`,wToB64(w));const s=sila(w);res.push({partiy:n,...s});console.error(igra,n,JSON.stringify(s))}
const zhivye=wFromB64(D.games[igra].weights),posl=f.w;let same=zhivye.length===posl.length;for(let i=0;same&&i<posl.length;i++)if(!Object.is(zhivye[i],posl[i]))same=false;
console.log(JSON.stringify({igra,trainGames_v_dannyh:D.games[igra].trainGames,posledniy_snimok_raven_zhivym:same,urovni:res,zhivaya:sila(zhivye)}))
