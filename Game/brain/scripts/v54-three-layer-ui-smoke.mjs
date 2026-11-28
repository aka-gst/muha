import fs from 'node:fs';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const ui=fs.readFileSync(new URL('../ui.js',import.meta.url),'utf8');

for(const needle of [
  'ДВА САМООБУЧАЮЩИХСЯ ИИ',
  'ONE FlyBrain',
  'AI Аналитик',
  'Локальный LLM-объяснитель',
  'flyExperienceOrigin',
  'analystExperienceOrigin',
  'llmExplainBtn'
]){
  if(!html.includes(needle))throw new Error('missing UI evidence: '+needle);
}
for(const needle of [
  'ПРОДОЛЖАЮ СТАРЫЙ ОПЫТ',
  'НОВЫЙ ОПЫТ В ЭТОЙ ИГРЕ',
  'ПРОДОЛЖАЮ СТАРУЮ МОДЕЛЬ',
  'НОВАЯ МОДЕЛЬ В ЭТОЙ ИГРЕ',
  "mode:'explain'",
  'buildLearningEvidence'
]){
  if(!ui.includes(needle))throw new Error('missing UI logic: '+needle);
}
console.log('V54 THREE-LAYER UI TRUTH OK');
