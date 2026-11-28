import fs from 'node:fs';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const ui=fs.readFileSync(new URL('../ui.js',import.meta.url),'utf8');
const ctl=fs.readFileSync(new URL('../core/controller.js',import.meta.url),'utf8');

for(const s of [
 'ДОКАЖИ, ЧТО ТЫ НАУЧИЛАСЬ',
 'ЭВОЛЮЦИЯ ЭТОЙ СЕССИИ',
 'ЭКСПОРТ EVIDENCE JSON',
 'ЭКСПОРТ ОТЧЁТА .MD',
 'ДВА САМООБУЧАЮЩИХСЯ ИИ',
 'Локальный LLM-объяснитель'
]) if(!html.includes(s))throw new Error('missing v1 UI: '+s);

for(const s of [
 'Number(opts?.target)||50' /* v56: по умолчанию 50 (v55), школа v53 передаёт свой target */,
 'frozenSessionProof',
 'buildEvidenceExport',
 'pushEvolution',
 'adapterValidation'
]) if(!ui.includes(s))throw new Error('missing v1 UI logic: '+s);

if(!ctl.includes('validateGameAdapter'))throw new Error('controller does not validate adapter');
if(!ctl.includes("this.adapterValidation?.learningSafe!==false"))throw new Error('unsafe learning is not gated');

console.log('V55 ADAPTIVE PLAY V1 TRUTH OK');
