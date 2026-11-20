import fsp from 'node:fs/promises';
import path from 'node:path';import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),FILE=path.join(ROOT,'data','projects.json');
const [id0,name0,path0,description0]=process.argv.slice(2);const id=String(id0||'').trim().toLowerCase().replace(/[^a-z0-9_-]+/g,'-');
if(!id||!name0){console.error('Нужны ID и название');process.exit(2)}
let db;try{db=JSON.parse(await fsp.readFile(FILE,'utf8'))}catch{db={version:1,projects:[]}}
const item={id,name:String(name0).trim(),kind:'external',status:'linked',description:String(description0||'').trim(),path:String(path0||'').trim(),linkedAt:new Date().toISOString()};
const i=(db.projects||[]).findIndex(x=>x.id===id);if(i>=0)db.projects[i]={...db.projects[i],...item};else(db.projects??=[]).push(item);
await fsp.writeFile(FILE,JSON.stringify(db,null,2)+'\n');console.log(`✓ ${item.name} добавлен как ${item.id}`);console.log(item.path||'(путь не указан)');
