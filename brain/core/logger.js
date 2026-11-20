const BUILD='56.0.0-school-insight';
const KEY='flybox-v24-logqueue';
const sid=()=>{try{return crypto.randomUUID()}catch{return Math.random().toString(36).slice(2)+Date.now().toString(36)}};
function load(){try{if(!globalThis.localStorage)return [];const x=JSON.parse(globalThis.localStorage.getItem(KEY)||'[]');return Array.isArray(x)?x.slice(-1800):[]}catch{return []}}
function save(q){try{if(!globalThis.localStorage)return false;globalThis.localStorage.setItem(KEY,JSON.stringify(q.slice(-1800)));return true}catch{return false}}
const clean=v=>{try{return JSON.parse(JSON.stringify(v,(k,x)=>typeof x==='string'&&x.length>4000?x.slice(0,4000)+'…':x))}catch{return {value:String(v)}}};
export class SessionLogger{
 constructor(build=BUILD){
   this.build=build;this.queue=load();this.timer=0;this.listeners=new Set();this.online=true;this.flushing=false;this.seq=0;this.spoolOk=true;this.spoolFailures=0;this.spoolBytes=0;
   const ss=globalThis.sessionStorage;this.pageId=sid();this.sessionId=(ss?.getItem?.('flybox-v24-session'))||sid();try{ss?.setItem?.('flybox-v24-session',this.sessionId)}catch{}
   this.isBrowser=typeof window!=='undefined'&&typeof document!=='undefined';if(this.isBrowser)this._installGlobal();
   const nav=globalThis.navigator||{},loc=globalThis.location||{href:'node://test'};this.emit('client-session-start',{url:loc.href||'',userAgent:nav.userAgent||'node-test',platform:nav.platform||globalThis.process?.platform||'',language:nav.language||'',online:nav.onLine!==false,viewport:[globalThis.innerWidth||0,globalThis.innerHeight||0],dpr:globalThis.devicePixelRatio||1});
 }
 _installGlobal(){
   addEventListener('error',e=>this.emit('window-error',{level:'error',message:e.message,source:e.filename,line:e.lineno,col:e.colno,stack:String(e.error?.stack||'')}));
   addEventListener('unhandledrejection',e=>this.emit('unhandled-rejection',{level:'error',message:String(e.reason?.message||e.reason),stack:String(e.reason?.stack||'')}));
   addEventListener('online',()=>this.emit('browser-online',{online:true}));
   addEventListener('offline',()=>this.emit('browser-offline',{level:'error',online:false}));
   addEventListener('visibilitychange',()=>this.emit('visibility',{state:document.visibilityState}));
   addEventListener('pageshow',e=>this.emit('pageshow',{persisted:!!e.persisted}));
   addEventListener('pagehide',e=>{this.emit('pagehide',{persisted:!!e.persisted});this.flush(true)});
   try{new PerformanceObserver(list=>{for(const e of list.getEntries())if(e.duration>=80)this.emit('long-task',{level:'warn',duration:+e.duration.toFixed(1),start:+e.startTime.toFixed(1)})}).observe({type:'longtask',buffered:true})}catch{}
 }
 emit(event,data={}){
   const e={ts:new Date().toISOString(),mono:+performance.now().toFixed(1),seq:++this.seq,event,build:this.build,clientSession:this.sessionId,pageId:this.pageId,...clean(data)};
   this.queue.push(e);if(this.queue.length>2200)this.queue.splice(0,this.queue.length-2200);this.spoolBytes=JSON.stringify(this.queue).length;const persisted=save(this.queue);this.spoolOk=!!persisted;if(!persisted)this.spoolFailures++;
   if(this.queue.length>160)this.flush();else this.schedule();
   for(const fn of this.listeners)try{fn(e)}catch{}
   return e;
 }
 schedule(){if(this.timer)return;this.timer=setTimeout(()=>{this.timer=0;this.flush()},450)}
 async flush(force=false){
   if(this.flushing||!this.queue.length)return false;if(this.timer){clearTimeout(this.timer);this.timer=0}this.flushing=true;
   // Chrome limits keepalive request bodies. Build a bounded batch and only use
   // keepalive for the small pagehide flush; normal logging uses an ordinary fetch.
   let q=[];let body='[]';for(const e of this.queue.slice(0,220)){const next=[...q,e],raw=JSON.stringify(next);if(raw.length>180000&&q.length)break;q=next;body=raw}
   const ctrl=new AbortController(),t=setTimeout(()=>ctrl.abort(),force?1800:3200),keepalive=!!force&&body.length<55000;
   try{const r=await fetch('/api/log',{method:'POST',headers:{'content-type':'application/json','x-flybox-client-session':this.sessionId,'x-flybox-page':this.pageId},body,keepalive,signal:ctrl.signal});if(!r.ok)throw new Error(`HTTP ${r.status}`);this.queue.splice(0,q.length);this.spoolBytes=JSON.stringify(this.queue).length;this.spoolOk=save(this.queue);if(!this.spoolOk)this.spoolFailures++;this.online=true;return true}
   catch{this.online=false;this.scheduleRetry();return false}
   finally{clearTimeout(t);this.flushing=false}
 }
 scheduleRetry(){if(this.timer)return;this.timer=setTimeout(()=>{this.timer=0;this.flush()},2800)}
 subscribe(fn){this.listeners.add(fn);return()=>this.listeners.delete(fn)}
 stats(){return {queued:this.queue.length,online:this.online,sessionId:this.sessionId,pageId:this.pageId,seq:this.seq,spoolOk:this.spoolOk,spoolFailures:this.spoolFailures,spoolBytes:this.spoolBytes}}
 snapshot(){return {stats:this.stats(),events:this.queue.slice(-1800)}}
}
