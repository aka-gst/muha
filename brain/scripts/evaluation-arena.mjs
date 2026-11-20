// v44 Evaluation Arena: ONE FlyBrain only. Real browser episodes only.
// ZERO and LEARNED are frozen; TRAIN is never used as proof of learning.
import fsp from 'node:fs/promises';

const avg=(rows,key)=>rows.length?rows.reduce((s,r)=>s+(Number(r[key])||0),0)/rows.length:0;
const median=(rows,key)=>{if(!rows.length)return 0;const a=rows.map(r=>Number(r[key])||0).sort((x,y)=>x-y),m=Math.floor(a.length/2);return a.length%2?a[m]:(a[m-1]+a[m])/2};
const round=(n,d=2)=>Number(Number(n||0).toFixed(d));
const sessions=rows=>new Set(rows.map(r=>String(r.serverSession||'')).filter(Boolean)).size;
const summarize=rows=>({games:rows.length,meanScore:round(avg(rows,'score')),medianScore:round(median(rows,'score')),bestScore:rows.length?Math.max(...rows.map(r=>Number(r.score)||0)):0,meanLines:round(avg(rows,'lines')),medianLines:round(median(rows,'lines')),meanTurns:round(avg(rows,'turns')),invalidMoves:rows.reduce((s,r)=>s+(Number(r.invalidMoves)||0),0),invalidPerGame:round(rows.length?rows.reduce((s,r)=>s+(Number(r.invalidMoves)||0),0)/rows.length:0,3),sessions:sessions(rows),policyVersions:[...new Set(rows.map(r=>Number(r.policyVersion)||0).filter(Boolean))].sort((a,b)=>a-b)});
async function readEpisodes(file){let raw='';try{raw=await fsp.readFile(file,'utf8')}catch{}const rows=[];for(const line of raw.split(/\n/)){if(!line.trim())continue;try{const r=JSON.parse(line);if(r&&r.type!=='sim'&&r.score!=null&&(r.brainEngine==='flybrain-dqn-local/1'||Number(r.policyVersion)===44))rows.push(r)}catch{}}return rows}
export function createEvaluationArena({liveFile}){
 async function status(){
  const all=await readEpisodes(liveFile),evalRows=all.filter(r=>['learned','zero'].includes(r.evaluationMode)),policyVersion=evalRows.reduce((m,r)=>Math.max(m,Number(r.policyVersion)||0),0),sameVersion=r=>!policyVersion||Number(r.policyVersion)===policyVersion;
  const learned=all.filter(r=>r.evaluationMode==='learned'&&sameVersion(r)),zero=all.filter(r=>r.evaluationMode==='zero'&&sameVersion(r)),train=all.filter(r=>(!r.evaluationMode||r.evaluationMode==='auto'||r.evaluationMode==='train')&&sameVersion(r));
  const l=summarize(learned),z=summarize(zero),a=summarize(train),requiredPerPolicy=50,equalVolume=Math.min(z.games,l.games),volumeReady=z.games>=requiredPerPolicy&&l.games>=requiredPerPolicy,restartReplicated=z.sessions>=2&&l.sessions>=2,scoreHigher=l.meanScore>z.meanScore&&l.medianScore>z.medianScore,lineHigher=l.meanLines>=z.meanLines,invalidNotWorse=l.invalidPerGame<=z.invalidPerGame;
  let evidenceState='insufficient',conclusion='Недостаточно реальных frozen-партий ZERO и LEARNED. Нельзя утверждать, что FlyBrain научился.';
  if(volumeReady&&!restartReplicated){evidenceState='needs-restart-replication';conclusion='Объём ZERO/LEARNED набран, но сравнение ещё не повторено после перезапуска.'}
  else if(volumeReady&&restartReplicated&&scoreHigher&&lineHigher&&invalidNotWorse){evidenceState='supported';conclusion='На реальных frozen-партиях LEARNED устойчиво выше чистого ZERO; сравнение повторено после перезапуска.'}
  else if(volumeReady&&restartReplicated){evidenceState='not-supported';conclusion='Данных достаточно, но устойчивое улучшение LEARNED над чистым ZERO не подтверждено.'}
  return {schema:'flybox.neon-evaluation-arena/2',source:'real-browser-episodes-only',brain:'flybrain-dqn-local/1',policyVersion:policyVersion||null,requiredPerPolicy,equalComparableGames:equalVolume,volumeReady,restartReplicated,evidenceState,zero:z,learned:l,train:a,auto:a,baseline:null,criteria:{meanScoreHigher:l.meanScore>z.meanScore,medianScoreHigher:l.medianScore>z.medianScore,meanLinesNotLower:lineHigher,invalidMovesNotWorse:invalidNotWorse},conclusion,note:'TRAIN не является доказательством. ZERO и LEARNED заморожены. Никакой solver/MaleCNS/base policy в сравнении нет.'};
 }
 return {status,readEpisodes:()=>readEpisodes(liveFile)};
}
