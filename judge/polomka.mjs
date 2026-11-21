// Проверка поломкой (п.6): судья с испорченным правилом обязан разойтись с настоящей игрой.
// Берёт счета мухи, снятые в НАСТОЯЩЕЙ игре на странице (вывод sverka-muhi.cjs), и пересчитывает их
// исправным и испорченным судьёй. Исправный — все совпадают; испорченный — хотя бы часть расходится.
// Запуск: node judge/polomka.mjs <вывод сверки> lines|tetcolor
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url));const [file,game]=process.argv.slice(2);
// строки сверки идут группами, после группы — «ИТОГ <игра> <сила>: …»; сила берётся оттуда
const rows=[];{let buf=[];for(const l of fs.readFileSync(file,'utf8').split('\n')){if(l.startsWith('{'))buf.push(JSON.parse(l));else{const m=l.match(/^ИТОГ (\S+) (\S+):/);if(m){if(m[1]===game)for(const r of buf)if(r.муха_стр!==undefined)rows.push({...r,sila:m[2]});buf=[]}}}}
const POLOMKI={lines:[['const gained','g.score += 50 + (found.size - 5) * 40','g.score += 55 + (found.size - 5) * 40'],['бомба','g.score += hit.length * 5','g.score += hit.length * 6']],
  tetcolor:[['каскад','points += m.size * m.size * 2 ** (k - 1)','points += m.size * m.size * 2 ** k'],['три в ряд','if (run.length >= 3)','if (run.length >= 4)']]};
const src=fs.readFileSync(path.join(HERE,game==='lines'?'lines.cjs':'tetcolor.cjs'),'utf8');
async function schet(variant,tag){const tmp=fs.mkdtempSync(path.join(HERE,'.polomka-'));try{
  for(const f of fs.readdirSync(HERE))if(/\.(cjs|mjs)$/.test(f))fs.copyFileSync(path.join(HERE,f),path.join(tmp,f));
  fs.writeFileSync(path.join(tmp,game==='lines'?'lines.cjs':'tetcolor.cjs'),variant);
  fs.writeFileSync(path.join(tmp,'muha-sim.mjs'),fs.readFileSync(path.join(HERE,'muha-sim.mjs'),'utf8').replace("path.join(HERE,'..','web','muha')",JSON.stringify(path.join(HERE,'..','web','muha'))));
  const m=await import(path.join(tmp,'muha-sim.mjs')+'?'+tag);let razoshlos=0;
  for(const r of rows){const s=m.flyGame(game,r.sila||'obuchennaya',r.seed).score;if(s!==r.муха_стр)razoshlos++}return razoshlos}finally{fs.rmSync(tmp,{recursive:true,force:true})}}
console.log(game,'партий из настоящей игры:',rows.length);
console.log('исправный судья: разошлось',await schet(src,'ok'));
for(const [name,a,b] of POLOMKI[game]){if(src.split(a).length!==2){console.log('якорь поломки не найден:',name);process.exit(1)}console.log(`поломка «${name}»: разошлось`,await schet(src.replace(a,b),name))}
