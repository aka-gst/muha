// Арена мух внутри /muha/ (Сергей 27.11): карточка «Арена мух» → петля боя идёт, карточки мух спрятаны, кнопка «В АРЕНУ»
// ведёт на /muha/arena/; Линии возвращают всё как было. Без окна, без звука, ?test. Код 1 — плохо.
const {chromium}=require('playwright');const B=process.env.BASE||'http://127.0.0.1:4420/muha/';
(async()=>{const br=await chromium.launch({headless:true,args:['--mute-audio','--autoplay-policy=no-user-gesture-required']});let bad=0;
for(const [w,h,t] of [[1512,860,false],[390,844,true]]){const ctx=await br.newContext({viewport:{width:w,height:h},isMobile:t,hasTouch:t,locale:'ru-RU'});
  await ctx.addInitScript(()=>{try{localStorage.setItem('muha-lang','ru')}catch{}});const pg=await ctx.newPage();await pg.goto(`${B}?quiet&test`);await pg.waitForTimeout(2500);
  const r={karta:await pg.evaluate(()=>{const e=document.getElementById('gArena').getBoundingClientRect();return e.width>40&&e.bottom<=innerHeight})};
  await pg.click('#gArena');await pg.waitForTimeout(2500);
  r.vybor=await pg.evaluate(()=>{const v=document.getElementById('arenaVideo'),f=document.querySelector('.start .f');return {knopka:document.getElementById('play').textContent,video_idyot:v.currentTime>0.3&&!v.paused,
    video_vidno:v.getBoundingClientRect().height>60,muhi_skryty:getComputedStyle(f).display==='none',prokrutka:document.documentElement.scrollHeight-innerHeight}});
  if(process.env.OUT)await pg.screenshot({path:`${process.env.OUT}/arena-vybor-${w}x${h}.png`});
  const [nav]=await Promise.all([pg.waitForNavigation({timeout:8000}).catch(()=>null),pg.click('#play')]);r.pereshla=new URL(pg.url()).pathname;
  await pg.goBack().catch(()=>{});await pg.waitForTimeout(2500);await pg.click('#gLines');await pg.waitForTimeout(800);
  r.nazad=await pg.evaluate(()=>({knopka:document.getElementById('play').textContent,muhi:getComputedStyle(document.querySelector('.start .f')).display!=='none',arena:!document.getElementById('arenaInfo').hidden}));
  const ok=r.karta&&r.vybor.knopka==='В АРЕНУ'&&r.vybor.video_idyot&&r.vybor.video_vidno&&r.vybor.muhi_skryty&&r.vybor.prokrutka<=0&&r.pereshla==='/muha/arena/'&&r.nazad.knopka==='ИГРАТЬ'&&r.nazad.muhi&&!r.nazad.arena;
  if(!ok)bad++;console.log(`${w}x${h}`,ok?'ОК':'ПЛОХО',JSON.stringify(r));await ctx.close()}
await br.close();process.exit(bad?1:0)})();
