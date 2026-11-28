const DB='flybox-one-flybrain';
const LEGACY_DB='flybox-v44-one-brain';
const STORE='kv';
const KEY='flybrain';
const FALLBACK='flybox-one-flybrain-state';
const LEGACY_FALLBACK='flybox-v44-flybrain-state';
function openDb(name=DB){return new Promise((resolve,reject)=>{if(!('indexedDB' in globalThis))return reject(new Error('IndexedDB unavailable'));const r=indexedDB.open(name,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE)};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||new Error('IndexedDB open failed'))})}
async function idbGet(name=DB){const db=await openDb(name);return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readonly'),r=tx.objectStore(STORE).get(KEY);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error);tx.oncomplete=()=>db.close()})}
async function idbPut(value,name=DB){const db=await openDb(name);return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(value,KEY);tx.oncomplete=()=>{db.close();resolve(true)};tx.onerror=()=>{db.close();reject(tx.error||new Error('IndexedDB write failed'))}})}
const valid=x=>x?.version===44&&x?.engine==='flybrain-dqn-local/1';
export async function loadBrowserState(){
 try{const x=await idbGet();if(valid(x))return {state:x,backend:'indexeddb:flybrain'}}catch{}
 try{const x=JSON.parse(localStorage.getItem(FALLBACK)||'null');if(valid(x)){try{await idbPut(x)}catch{}return {state:x,backend:'localStorage:flybrain'}}}catch{}
 // One-time migration from the old v44 browser namespace. This is still the same ONE FlyBrain state, not a legacy external brain.
 try{const x=await idbGet(LEGACY_DB);if(valid(x)){try{await idbPut(x)}catch{}return {state:x,backend:'indexeddb:migrated-v44'}}}catch{}
 try{const x=JSON.parse(localStorage.getItem(LEGACY_FALLBACK)||'null');if(valid(x)){try{await idbPut(x)}catch{}return {state:x,backend:'localStorage:migrated-v44'}}}catch{}
 return {state:null,backend:'none:new-flybrain'}
}
export async function saveBrowserState(state){const bytes=new Blob([JSON.stringify(state)]).size;try{await idbPut(state);try{localStorage.setItem(FALLBACK,JSON.stringify({version:44,engine:'flybrain-dqn-local/1',updatedAt:state.updatedAt,modes:Object.fromEntries(Object.entries(state.modes||{}).map(([k,v])=>[k,{revision:v.revision||0,outcomes:v.outcomes||0,trainingSteps:v.trainingSteps||0}]))}))}catch{}return {ok:true,backend:'indexeddb:flybrain',bytes}}catch(e){try{localStorage.setItem(FALLBACK,JSON.stringify(state));return {ok:true,backend:'localStorage:flybrain',bytes,error:String(e?.message||e)}}catch(e2){return {ok:false,backend:'none',bytes,error:`IndexedDB: ${e?.message||e}; localStorage: ${e2?.message||e2}`}}}}
export async function clearBrowserState(){for(const name of [DB,LEGACY_DB])try{const db=await openDb(name);await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(KEY);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});db.close()}catch{}try{localStorage.removeItem(FALLBACK);localStorage.removeItem(LEGACY_FALLBACK)}catch{}}
