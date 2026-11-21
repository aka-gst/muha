// Сборка поединка для сайта — самодостаточная папка build/poedinok/ (выкладывается в /muha/poedinok/).
// Берёт web/poedinok/index.html и проходит граф import/fetch от него: в папку попадают ровно те файлы,
// которые страница загружает (копии модулей Мухи), остальная /muha/ на сайте не трогается.
// Пути внутри: страница ../muha/… и ../art/… → muha/…, art/…. Печатает белый список с sha256.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),WEB=path.join(ROOT,'web'),OUT=path.join(ROOT,'build','poedinok');
fs.rmSync(OUT,{recursive:true,force:true});fs.mkdirSync(OUT,{recursive:true});
const need=new Set();const strip=u=>u.split('?')[0];
function walk(rel){if(need.has(rel))return;need.add(rel);if(!/\.m?js$/.test(rel))return;const src=fs.readFileSync(path.join(WEB,rel),'utf8'),dir=path.dirname(rel);
  for(const m of src.matchAll(/(?:from\s*|import\s*\(\s*|new URL\(\s*`?)['"`](\.{1,2}\/[^'"`$?]+)/g)){const r=path.normalize(path.join(dir,strip(m[1])));if(fs.existsSync(path.join(WEB,r)))walk(r)}
  if(/mb-data\.json/.test(src))walk(path.normalize(path.join(dir,'mb-data.json')))}
let html=fs.readFileSync(path.join(WEB,'poedinok','index.html'),'utf8');
for(const m of html.matchAll(/(?:src|href)="(\.\.\/[^"]+)"/g))walk(path.normalize(path.join('poedinok',strip(m[1]))));
need.add('poedinok/duel.css');
html=html.replace(/(src|href)="\.\.\//g,'$1="');fs.writeFileSync(path.join(OUT,'index.html'),html);
const list=[['index.html',html]];
for(const rel of [...need].sort()){if(rel==='poedinok/index.html')continue;const dst=rel.startsWith('poedinok/')?rel.slice(9):rel;fs.mkdirSync(path.join(OUT,path.dirname(dst)),{recursive:true});fs.copyFileSync(path.join(WEB,rel),path.join(OUT,dst));list.push([dst,fs.readFileSync(path.join(OUT,dst))])}
console.log(`build/poedinok — ${list.length} файлов, выкладывать в /muha/poedinok/:`);
for(const [f,b] of list)console.log(`${crypto.createHash('sha256').update(b).digest('hex')}  ${String(b.length).padStart(7)}  ${f}`);
