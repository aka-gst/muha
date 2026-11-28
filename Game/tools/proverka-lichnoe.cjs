// Личный рекорд и серия (разбор Fable 27.11, п.4): в чистом браузере под «ТЫ» — «играешь своей рукой»; после партии — «твой лучший:
// <разница из итога> · 1 партия»; после второй — «2 партии»; переживает перезагрузку. Без окна, без звука, ?test. Код 1 — плохо.
const {chromium}=require('playwright');const B=process.env.BASE||'http://127.0.0.1:4420/muha/';
const zhdat=async(pg,fn,ms)=>{const t0=Date.now();while(Date.now()-t0<ms){if(await pg.evaluate(fn))return true;await pg.waitForTimeout(200)}return false};
const pod=pg=>pg.evaluate(()=>document.querySelector('.start .side.you small').textContent);
async function partiya(pg){await pg.click('#play');await zhdat(pg,()=>document.body.classList.contains('playing'),20000);await pg.waitForTimeout(3000);
  pg.once('dialog',d=>d.accept());await pg.click('#go');await zhdat(pg,()=>document.getElementById('end').open,30000);
  const d=await pg.evaluate(()=>+document.getElementById('sYou').textContent-+document.getElementById('sFly').textContent);await pg.click('#close');await pg.waitForTimeout(1500);return d}
(async()=>{const br=await chromium.launch({headless:true,args:['--mute-audio']});const ctx=await br.newContext({viewport:{width:1512,height:860},locale:'ru-RU'});
  await ctx.addInitScript(()=>{try{localStorage.setItem('muha-lang','ru')}catch{}});const pg=await ctx.newPage();
  await pg.goto(`${B}?game=lines&quiet&test`);await pg.waitForTimeout(2500);const r={до:await pod(pg)};
  r.разница1=await partiya(pg);r.после1=await pod(pg);r.разница2=await partiya(pg);r.после2=await pod(pg);
  await pg.reload();await pg.waitForTimeout(2500);r.после_перезагрузки=await pod(pg);
  const luch=Math.max(r.разница1,r.разница2),zn=d=>(d>0?'+':'')+d;
  const ok=r.до==='играешь своей рукой'&&r.после1.startsWith(`твой лучший: ${zn(r.разница1)} · 1 партия`)&&r.после2.startsWith(`твой лучший: ${zn(luch)} · 2 партии`)&&r.после_перезагрузки===r.после2;
  console.log(ok?'ОК':'ПЛОХО',JSON.stringify(r));await br.close();process.exit(ok?0:1)})();
