const ports=[4280,4281,4173,4174,4175,4194,4195,4200,4201,4210,4211,4212,4220,4221,4222];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let killed=[];
for(const port of ports){
  let h=null;
  try{const c=new AbortController();const t=setTimeout(()=>c.abort(),350);const r=await fetch(`http://127.0.0.1:${port}/api/health`,{cache:'no-store',signal:c.signal});clearTimeout(t);if(r.ok)h=await r.json()}catch{}
  const pid=Number(h?.pid);const build=String(h?.build||'');
  if(Number.isInteger(pid)&&pid>1&&pid!==process.pid&&(build||h?.state||h?.log)){
    try{process.kill(pid,'SIGTERM');killed.push({port,pid,build:build||'unknown',signal:'SIGTERM'});console.log(`Stopping old FlyBox PID ${pid} on :${port} build=${build||'unknown'}`)}catch{}
  }
}
if(killed.length){await wait(550);for(const x of killed){try{process.kill(x.pid,0);process.kill(x.pid,'SIGKILL');x.signal='SIGKILL';console.log(`Force-killed stale FlyBox PID ${x.pid}`)}catch{}}}
console.log(`old-server-scan: ${killed.length} stopped`);
