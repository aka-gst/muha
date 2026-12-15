// Местный стенд поединка «ты против мухи»: на одном адресе (как на aka-gst.ru) отдаёт
//   /lines/…     — Неон Линии из папки LINES_DIR (репо neon-lines, ветка с крючком ?fly),
//   /tetcolor/…, /_next/… — Тетколор: прокси к его серверу TETCOLOR_URL (vinext start, ветка с крючком ?fly),
//   /muha/…      — страницы Мухи (папка web этого репо).
// POEDINOK_DIR=build/poedinok — отдавать /muha/poedinok/ из собранной папки (проверка перед выкладкой).
// OBLAKO_URL=http://127.0.0.1:8098 — /oblako/* идёт в местное облако игр (PocketBase-проба: лидерборд поединка).
// /api/* — заглушка (лидерборд не трогается), общие файлы сайта (/tour.js, /player-name.js, /game-menu.css, /pulse) — пустые.
// Запуск: LINES_DIR=… TETCOLOR_URL=http://127.0.0.1:3000 PORT=4410 node tools/stend-poedinka.mjs
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const LINES=process.env.LINES_DIR,TET=process.env.TETCOLOR_URL,PORT=Number(process.env.PORT||4410);
if(!LINES||!TET){console.error('Нужны LINES_DIR и TETCOLOR_URL');process.exit(2)}
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.mp3':'audio/mpeg','.webmanifest':'application/manifest+json'};
function file(res,base,rel){const p=path.normalize(path.join(base,rel==='/'||rel===''?'index.html':rel));if(!p.startsWith(base)){res.writeHead(403);return res.end()}
  fs.stat(p,(e,st)=>{const f=!e&&st.isDirectory()?path.join(p,'index.html'):p;fs.readFile(f,(err,buf)=>{if(err){res.writeHead(404);return res.end('нет')}res.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});res.end(buf)})})}
function proxy(req,res,target,base=TET){const u=new URL(target,base);const r=http.request(u,{method:req.method,headers:{...req.headers,host:u.host}},up=>{res.writeHead(up.statusCode||502,up.headers);up.pipe(res)});r.on('error',()=>{res.writeHead(502);res.end('Тетколор не отвечает')});req.pipe(r)}
http.createServer((req,res)=>{const u=new URL(req.url,'http://x'),p=decodeURIComponent(u.pathname);
  if(process.env.OBLAKO_URL&&p.startsWith('/oblako/'))return proxy(req,res,p.slice(7)+u.search,process.env.OBLAKO_URL);
  if(p.startsWith('/api/')){res.writeHead(200,{'content-type':'application/json'});return res.end(p.includes('scores')?'{"scores":[]}':'{}')}
  if(['/tour.js','/player-name.js','/game-menu.css'].includes(p)||p.startsWith('/pulse/')){res.writeHead(200,{'content-type':MIME[path.extname(p)]||'text/plain'});return res.end('')}
  if(p==='/lines'||p==='/tetcolor'||p==='/muha'){res.writeHead(302,{location:p+'/'+u.search});return res.end()}
  if(p.startsWith('/lines/'))return file(res,path.resolve(LINES),p.slice(6));
  if(process.env.MUHA_DIR&&p.startsWith('/muha/'))return file(res,path.resolve(process.env.MUHA_DIR),p.slice(5));   // проверка собранной /muha/ для сайта
  if(process.env.POEDINOK_DIR&&p.startsWith('/muha/poedinok/'))return file(res,path.resolve(process.env.POEDINOK_DIR),p.slice(15));   // проверка собранной папки
  if(p.startsWith('/muha/'))return file(res,path.join(ROOT,'web'),p.slice(5));
  if(p.startsWith('/tetcolor/'))return proxy(req,res,p.slice(9)+u.search);
  return proxy(req,res,p+u.search);   // /_next/…, /favicon.svg и прочее Тетколора
}).listen(PORT,process.env.HOST||'127.0.0.1',()=>console.log(`СТЕНД http://${process.env.HOST||'127.0.0.1'}:${PORT}/muha/`)); // HOST=0.0.0.0 — для телефона и фермы в домашней сети
