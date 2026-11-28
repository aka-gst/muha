// Поведение после партии (разбор Fable 27.11, пункт 1): после «Закрыть» ИГРАТЬ рабочая и запускает партию;
// «Ещё раз» — реванш в одно нажатие (партия идёт без второго нажатия); п.2 — итог поверх финальных досок: стартовый экран и шторка
// не закрывают поля, обе доски видны вне окна итога, крупный счёт = счёт в шапке. Без окна, без звука, ?test. OUT=папка — кадры итога.
// Запуск: NODE_PATH=$(npm root -g) [BASE=http://127.0.0.1:4420/muha/] node tools/proverka-itog.cjs  → код 1, если плохо.
const {chromium}=require('playwright');const B=process.env.BASE||'http://127.0.0.1:4420/muha/';
const zhdat=async(pg,fn,ms)=>{const t0=Date.now();while(Date.now()-t0<ms){if(await pg.evaluate(fn))return true;await pg.waitForTimeout(200)}return false};
async function sdatsya(pg){await zhdat(pg,()=>document.body.classList.contains('playing'),20000);pg.once('dialog',d=>d.accept());await pg.click('#go');
  return zhdat(pg,()=>document.getElementById('end').open,30000)}
(async()=>{const br=await chromium.launch({headless:true,args:['--mute-audio']});let bad=0;
for(const [w,h,t,g] of [[1512,860,false,'lines'],[390,844,true,'tetcolor']]){
  const ctx=await br.newContext({viewport:{width:w,height:h},hasTouch:t,isMobile:t});const pg=await ctx.newPage();
  await pg.goto(`${B}?game=${g}&quiet&test`);await pg.waitForTimeout(2500);await pg.click('#play');
  const r={};r.итог1=await sdatsya(pg);
  await pg.waitForTimeout(1500);
  r.доски=await pg.evaluate(()=>{const d=document.getElementById('end').getBoundingClientRect(),vis=id=>{const f=document.getElementById(id).closest('.slot').getBoundingClientRect();
      // видимая площадь поля вне окна итога, доля
      const ix=Math.max(0,Math.min(f.right,d.right)-Math.max(f.left,d.left)),iy=Math.max(0,Math.min(f.bottom,d.bottom)-Math.max(f.top,d.top));return Math.round((1-ix*iy/(f.width*f.height))*100)};
    const st=id=>getComputedStyle(document.getElementById(id)).display;
    return {старт:st('start'),шторка:st('coverYou'),ты_видно:vis('fYou')+'%',муха_видно:vis('fFly')+'%',крупно:(document.getElementById('itY')?.textContent??'нет')+':'+(document.getElementById('itF')?.textContent??'нет'),шапка:document.getElementById('sYou').textContent+':'+document.getElementById('sFly').textContent,
      нехватка:document.getElementById('nehvat')?.textContent??'нет'}});
  r.итог_на_досках=r.доски.старт==='none'&&r.доски.шторка==='none'&&parseInt(r.доски.ты_видно)>=40&&parseInt(r.доски.муха_видно)>=40&&r.доски.крупно===r.доски.шапка;
  if(process.env.OUT)await pg.screenshot({path:`${process.env.OUT}/itog-${g}-${w}x${h}.png`});
  await pg.click('#close');r.играть_после_закрыть=await zhdat(pg,()=>{const b=document.getElementById('play');return !b.disabled&&getComputedStyle(document.getElementById('start')).display!=='none'},5000);
  r.надпись=await pg.evaluate(()=>document.getElementById('play').textContent);
  if(r.играть_после_закрыть){await pg.click('#play');r.запуск_после_закрыть=await zhdat(pg,()=>document.body.classList.contains('playing'),20000)}else r.запуск_после_закрыть=false;
  r.итог2=r.запуск_после_закрыть&&await sdatsya(pg);
  if(r.итог2){await pg.click('#again');r.реванш_одним_нажатием=await zhdat(pg,()=>document.body.classList.contains('playing'),20000)}else r.реванш_одним_нажатием=false;
  const ok=r.итог1&&r.итог_на_досках&&r.играть_после_закрыть&&r.запуск_после_закрыть&&r.реванш_одним_нажатием;if(!ok)bad++;
  console.log(`${g} ${w}x${h} ${ok?'ОК':'ПЛОХО'} ${JSON.stringify(r)}`);await ctx.close()}
await br.close();console.log(bad?`плохо: ${bad}`:'итог: всё ОК');process.exit(bad?1:0)})();
