// Запуск: NODE_PATH=$(npm root -g) node Game/tools/proverka-puls.cjs "https://aka-gst.ru/muha/?test&game=tetcolor" 60
// Пульс 250 мс и длинные задачи в странице и во всех рамках, 60 с партии Тетколора. Без окна и звука.
const {chromium}=require('playwright');const URL=process.argv[2];const SEK=+process.argv[3]||60;
const INIT=`(()=>{if(window.__p)return;window.__p={gaps:[],lt:[],t:performance.now()};setInterval(()=>{const n=performance.now();window.__p.gaps.push(Math.round(n-window.__p.t));window.__p.t=n},250);
try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__p.lt.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({type:'longtask',buffered:true})}catch(e){window.__p.err=String(e)}})()`;
(async()=>{const b=await chromium.launch({headless:true,args:['--mute-audio']});const pg=await (await b.newContext({viewport:{width:1512,height:860}})).newPage();
await pg.addInitScript(INIT);const errs=[];pg.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await pg.goto(URL,{waitUntil:'load'});await pg.waitForTimeout(2500);await pg.click('#play');const t0=Date.now();
const opros=[];while(Date.now()-t0<SEK*1000){const s=Date.now();let ok=true;try{await Promise.race([pg.evaluate(()=>1),new Promise((_,r)=>setTimeout(()=>r(0),5000))])}catch(e){ok=false}opros.push(Date.now()-s);await pg.waitForTimeout(1000)}
const res=[];for(const f of pg.frames()){try{const p=await Promise.race([f.evaluate(()=>window.__p&&{gaps:window.__p.gaps,lt:window.__p.lt,err:window.__p.err}),new Promise((_,r)=>setTimeout(()=>r(new Error('таймаут 10 с')),10000))]);
if(!p){res.push({url:f.url().slice(0,80),нет:1});continue}const g=p.gaps.slice(1);res.push({url:f.url().slice(0,80),пульсов:g.length,макс_пауза:Math.max(...g),пауз_больше_1с:g.filter(x=>x>1000).length,длинных:p.lt.length,макс_длинная:p.lt.reduce((m,x)=>Math.max(m,x[1]),0),сумма_длинных:p.lt.reduce((s,x)=>s+x[1],0),err:p.err})}catch(e){res.push({url:f.url().slice(0,80),ошибка:String(e).slice(0,100)})}}
console.log(JSON.stringify({URL,отклик_evaluate_мс_макс:Math.max(...opros),отклик_evaluate_больше_1с:opros.filter(x=>x>1000).length,рамки:res,ошибки:errs},null,1));await b.close()})();
