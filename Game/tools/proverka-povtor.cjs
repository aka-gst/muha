// Повтор и шаринг (разбор Fable 27.11): после партии «Повтор» проигрывает минуту на холсте (разные кадры), «Картинка итога» —
// PNG, «Сохранить ролик» — webm (на компьютере скачивание). Без окна, без звука, ?test. Код 1 — плохо. OUT=папка — сохранить файлы.
const {chromium}=require('playwright');const fs=require('fs');const B=process.env.BASE||'http://127.0.0.1:4420/muha/';
const zhdat=async(pg,fn,ms)=>{const t0=Date.now();while(Date.now()-t0<ms){if(await pg.evaluate(fn))return true;await pg.waitForTimeout(200)}return false};
(async()=>{const br=await chromium.launch({headless:true,args:['--mute-audio']});const ctx=await br.newContext({viewport:{width:1512,height:860},locale:'ru-RU',acceptDownloads:true});
  await ctx.addInitScript(()=>{try{localStorage.setItem('muha-lang','ru')}catch{}});const pg=await ctx.newPage();const r={};
  await pg.goto(`${B}?game=tetcolor&sila=obuchennaya&quiet&test`);await pg.waitForTimeout(2500);await pg.click('#play');await zhdat(pg,()=>document.body.classList.contains('playing'),25000);
  for(let i=0;i<10;i++){await pg.keyboard.press('Space').catch(()=>{});await pg.waitForTimeout(1200)}
  pg.once('dialog',d=>d.accept());await pg.click('#go');await zhdat(pg,()=>document.getElementById('end').open,30000);
  r.кнопка=await pg.evaluate(()=>!document.getElementById('povtorBtn').hidden&&getComputedStyle(document.getElementById('povtorBtn')).display!=='none');
  if(r.кнопка){await pg.click('#povtorBtn');const hashes=new Set();
    for(let i=0;i<12;i++){await pg.waitForTimeout(500);hashes.add(await pg.evaluate(()=>{const c=document.getElementById('povtorCv'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=0;for(let i=0;i<d.length;i+=997)h=(h*31+d[i])>>>0;return h}))}
    r.разных_кадров=hashes.size;
    if(process.env.OUT)await pg.screenshot({path:`${process.env.OUT}/povtor-1512x860.png`});
    const [d1]=await Promise.all([pg.waitForEvent('download',{timeout:15000}),pg.click('#povtorKart')]);const p1=await d1.path();r.картинка=`${d1.suggestedFilename()} ${fs.statSync(p1).size}`;
    if(process.env.OUT)fs.copyFileSync(p1,`${process.env.OUT}/muha-itog.png`);
    const [d2]=await Promise.all([pg.waitForEvent('download',{timeout:30000}),pg.click('#povtorRolik')]);const p2=await d2.path();r.ролик=`${d2.suggestedFilename()} ${fs.statSync(p2).size}`}
  const ok=r.кнопка&&r.разных_кадров>=3&&/muha-itog\.png \d{5,}/.test(r.картинка||'')&&/muha-povtor\.webm [1-9]\d{3,}/.test(r.ролик||'');
  console.log(ok?'ОК':'ПЛОХО',JSON.stringify(r));await br.close();process.exit(ok?0:1)})().catch(e=>{console.log('ПЛОХО',e.message.split('\n')[0]);process.exit(1)});
