// Дуэль дня («Добавить», разбор Fable 27.11): два разных браузера в «Дуэли дня» получают от судьи одно зерно, в обычном — разные;
// заголовок таблицы — «дуэль дня ДД.ММ», объявление на старте. Без окна, без звука, ?test. Код 1 — плохо.
const {chromium}=require('playwright');const B=process.env.BASE||'http://127.0.0.1:4420/muha/';
const zhdat=async(pg,fn,ms)=>{const t0=Date.now();while(Date.now()-t0<ms){if(await pg.evaluate(fn))return true;await pg.waitForTimeout(200)}return false};
async function igrok(br,den){const ctx=await br.newContext({viewport:{width:1512,height:860},locale:'ru-RU'});await ctx.addInitScript(()=>{try{localStorage.setItem('muha-lang','ru')}catch{}});
  const pg=await ctx.newPage();await pg.goto(`${B}?game=lines&quiet&test${den?'':'&sila=obuchennaya'}`);await pg.waitForTimeout(2500);
  if(den)await pg.click('#tDen');await pg.waitForTimeout(800);
  const vid=await pg.evaluate(()=>({zag:document.getElementById('startTopGame').textContent,obyav:document.getElementById('vyzovTxt').hidden?'':document.getElementById('vyzovTxt').textContent,
    sila:[...document.querySelectorAll('.sila button')].find(b=>b.getAttribute('aria-checked')==='true')?.dataset.s}));
  await pg.click('#play');await zhdat(pg,()=>document.body.classList.contains('playing'),25000);const st=await pg.evaluate(()=>{const s=window.__duel.state();return {seed:s.seed,startId:s.startId}});await ctx.close();return {...vid,...st}}
(async()=>{const br=await chromium.launch({headless:true,args:['--mute-audio']});
  const d1=await igrok(br,true),d2=await igrok(br,true),o1=await igrok(br,false),o2=await igrok(br,false);
  const ok=d1.seed===d2.seed&&!!d1.startId&&!!d2.startId&&o1.seed!==o2.seed&&/дуэль дня \d\d\.\d\d/.test(d1.zag)&&/Дуэль дня/.test(d1.obyav)&&d1.sila==='obuchennaya';
  console.log(ok?'ОК':'ПЛОХО',JSON.stringify({d1,d2,o1:o1.seed,o2:o2.seed}));await br.close();process.exit(ok?0:1)})().catch(e=>{console.log('ПЛОХО',e.message.split('\n')[0]);process.exit(1)});
