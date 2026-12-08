// Сборка /muha/ для сайта: build/muha-sayt/ — только поединок на играх Сергея и то, что он загружает
// (проход графа import/fetch от web/index.html), плюс переадресация poedinok/ → /muha/.
// Старая арена (arena.html, app.js…) на сайт не едет — она только для сборки «для друга», где его игр нет.
// Печатает белый список с sha256 — сайт кладёт ровно эти файлы вместо прежней /muha/.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),WEB=path.join(ROOT,'web'),OUT=path.join(ROOT,'build','muha-sayt');
fs.rmSync(OUT,{recursive:true,force:true});fs.mkdirSync(OUT,{recursive:true});
const need=new Set(['index.html','poedinok/index.html']);const strip=u=>u.split('?')[0];
function walk(rel){if(need.has(rel)&&rel!=='index.html')return;need.add(rel);if(!/\.(m?js|html|css)$/.test(rel))return;/* css — ради url(…) картинок (обложка шапки 08.12) */const src=fs.readFileSync(path.join(WEB,rel),'utf8'),dir=path.dirname(rel);
  for(const m of src.matchAll(/(?:from\s*|import\s*\(\s*|new URL\(\s*`?|(?:src|href)="|url\()['"`]?(\.{0,2}\/?[A-Za-z][^'"`$?\s]*\.(?:m?js|css|png|json|jpg|mp4))/g)){if(/^https?:|^\//.test(m[1]))continue;const r=path.normalize(path.join(dir,strip(m[1])));if(fs.existsSync(path.join(WEB,r)))walk(r)}
  if(/mb-data\.json/.test(src))walk(path.normalize(path.join(dir,'mb-data.json')))}
walk('index.html');
const list=[];for(const rel of [...need].sort()){fs.mkdirSync(path.join(OUT,path.dirname(rel)),{recursive:true});fs.copyFileSync(path.join(WEB,rel),path.join(OUT,rel));list.push([rel,fs.readFileSync(path.join(OUT,rel))])}
console.log(`build/muha-sayt — ${list.length} файлов, это вся /muha/ на сайте:`);
for(const [f,b] of list)console.log(`${crypto.createHash('sha256').update(b).digest('hex')}  ${String(b.length).padStart(7)}  ${f}`);
