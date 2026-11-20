const KEY_DEFS=[
 ['ArrowLeft','ArrowLeft','влево'],['ArrowRight','ArrowRight','вправо'],['ArrowUp','ArrowUp','вверх / поворот'],['ArrowDown','ArrowDown','вниз'],
 ['KeyW','w','W / вперёд'],['KeyA','a','A / влево'],['KeyS','s','S / назад'],['KeyD','d','D / вправо'],
 ['Space',' ','Space / действие'],['Enter','Enter','Enter'],['KeyE','e','E / действие'],['KeyF','f','F / действие'],['KeyQ','q','Q / действие'],
 ['KeyI','i','I'],['KeyJ','j','J'],['KeyK','k','K'],['KeyL','l','L']
];
const SCORE_HINTS=[
 ['score','score'],['points','points'],['lines','lines'],['coins','coins'],['level','level'],['progress','progress'],['distance','distance'],['kills','kills'],
 ['lives','lives'],['life','lives'],['health','health'],['hp','health'],['energy','energy'],['time','time'],['timer','time']
];
const TERMINAL_RX=/game\s*over|you\s*(won|win|lost|lose)|victory|defeat|побед|проигр|конец\s*игр/i;
const STRONG_POLICY_RX=/\b(autoplay|auto[_ -]?play|solver|solveGame|recommendMove|bestMove|perfectMove|aiMove|botMove|heuristicMove)\b/i;
function uniqBy(arr,key){const seen=new Set();return arr.filter(x=>{const k=key(x);if(seen.has(k))return false;seen.add(k);return true})}
export function inspectSourceText(text=''){
 const src=String(text);const keys=[];
 for(const [code,key,label] of KEY_DEFS){
  const variants=[code,key.length===1?`['\"]${key}['\"]`:key,`keyCode`];
  let hit=false;
  if(code.startsWith('Arrow'))hit=src.includes(code);
  else if(code==='Space')hit=/\bSpace\b|keyCode\s*===?\s*32|which\s*===?\s*32/.test(src);
  else if(code==='Enter')hit=/\bEnter\b|keyCode\s*===?\s*13|which\s*===?\s*13/.test(src);
  else {const upper=key.toUpperCase().charCodeAt(0);const re=new RegExp(`(?:event\\.key|e\\.key|key)\\s*={2,3}\\s*['\"]${key}['\"]|\\b${code}\\b|(?:keyCode|which)\\s*={2,3}\\s*${upper}`,'i');hit=re.test(src)}
  if(hit)keys.push({id:code.toLowerCase(),code,key,label});
 }
 const metrics=[];const lower=src.toLowerCase();for(const [needle,kind] of SCORE_HINTS)if(lower.includes(needle))metrics.push({kind,needle});
 const terminal=TERMINAL_RX.test(src);const policyRisk=STRONG_POLICY_RX.test(src);
 return {keys:uniqBy(keys,x=>x.code),metrics:uniqBy(metrics,x=>x.kind),terminal,policyRisk};
}
export async function buildAutoProfile(files=[],readText){
 let bytes=0,scanned=0;const combined={keys:[],metrics:[],terminal:false,policyRisk:false,files:[]};
 for(const f of files){
  if(scanned>=48||bytes>=4_000_000)break;if(!/\.(html?|m?js|cjs|ts|tsx|jsx)$/i.test(f.rel||''))continue;
  let txt='';try{txt=await readText(f.full,Math.min(900_000,4_000_000-bytes))}catch{continue}if(!txt)continue;scanned++;bytes+=Buffer.byteLength(txt);const r=inspectSourceText(txt);combined.keys.push(...r.keys);combined.metrics.push(...r.metrics);combined.terminal ||= r.terminal;combined.policyRisk ||= r.policyRisk;if(r.keys.length||r.metrics.length||r.terminal||r.policyRisk)combined.files.push(f.rel);
 }
 combined.keys=uniqBy(combined.keys,x=>x.code);combined.metrics=uniqBy(combined.metrics,x=>x.kind);
 if(!combined.keys.length)combined.keys=KEY_DEFS.slice(0,5).map(([code,key,label])=>({id:code.toLowerCase(),code,key,label,assumed:true}));
 const actionConfidence=combined.keys.some(x=>!x.assumed)?1:.3,rewardSignals=combined.metrics.filter(x=>['score','points','lines','coins','level','progress','distance','kills','lives','health','hp'].includes(x.kind)).length,rewardConfidence=Math.min(1,rewardSignals*.28+(combined.terminal?.22:0));
 const confidence=Math.round(100*(.48*actionConfidence+.52*rewardConfidence));
 return {...combined,scannedFiles:scanned,scannedBytes:bytes,actionConfidence:+actionConfidence.toFixed(2),rewardConfidence:+rewardConfidence.toFixed(2),confidence,learningReady:rewardConfidence>=.28,policyStatus:combined.policyRisk?'REVIEW_REQUIRED':'NO_OBVIOUS_AUTOPLAY'};
}
