// Вызов друга и «Тот же расклад» (разбор Fable 27.11, п.5 и п.1): А играет с обученной, «Вызвать друга» → ссылка в буфере;
// Б по ссылке: на старте строка вызова, ИГРАТЬ — то же зерно от сервера-судьи, в итоге сравнение с вызовом;
// «Тот же расклад» у А — новая партия на том же зерне. Без окна, без звука, ?test. Код 1 — плохо.
const {chromium}=require('playwright');const B=process.env.BASE||'http://127.0.0.1:4420/muha/';
const zhdat=async(pg,fn,ms)=>{const t0=Date.now();while(Date.now()-t0<ms){if(await pg.evaluate(fn))return true;await pg.waitForTimeout(200)}return false};
async function sdatsya(pg){await zhdat(pg,()=>document.body.classList.contains('playing'),25000);await pg.waitForTimeout(3000);pg.once('dialog',d=>d.accept());await pg.click('#go');return zhdat(pg,()=>document.getElementById('end').open,30000)}
const sost=pg=>pg.evaluate(()=>{const s=window.__duel.state();return {seed:s.seed,startId:s.startId}});
(async()=>{const br=await chromium.launch({headless:true,args:['--mute-audio']});const r={};
  const ca=await br.newContext({viewport:{width:1512,height:860},locale:'ru-RU'});await ca.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(B).origin});
  await ca.addInitScript(()=>{try{localStorage.setItem('muha-lang','ru')}catch{}});const a=await ca.newPage();
  await a.goto(`${B}?game=tetcolor&sila=obuchennaya&quiet&test`);await a.waitForTimeout(2500);await a.click('#play');await sdatsya(a);
  r.A=await sost(a);r.A_ty=await a.evaluate(()=>+document.getElementById('itY').textContent);
  await a.click('#drug');await a.waitForTimeout(500);const buf=await a.evaluate(()=>navigator.clipboard.readText());r.ssylka=(buf.match(/https?:\S+/)||[''])[0];
  const u=r.ssylka?new URL(r.ssylka):null;r.v_ssylke={zerno:u&&+u.searchParams.get('zerno'),ty:u&&+u.searchParams.get('ty'),sila:u&&u.searchParams.get('sila')};
  // «Тот же расклад»
  await a.click('#tot');await zhdat(a,()=>document.body.classList.contains('playing'),25000);r.A_povtor=await sost(a);
  // Б по ссылке
  const cb=await br.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ru-RU'});await cb.addInitScript(()=>{try{localStorage.setItem('muha-lang','ru')}catch{}});const b=await cb.newPage();
  await b.goto(r.ssylka.replace('test=1','quiet=1&test=1'));await b.waitForTimeout(2500);r.B_stroka=await b.evaluate(()=>{const e=document.getElementById('vyzovTxt');return e.hidden?'':e.textContent});
  await b.click('#play');await sdatsya(b);r.B=await sost(b);r.B_itog=await b.evaluate(()=>document.getElementById('nehvat').textContent);
  const ok=!!r.A.startId&&r.v_ssylke.zerno===r.A.seed&&r.v_ssylke.ty===r.A_ty&&r.v_ssylke.sila==='obuchennaya'&&r.A_povtor.seed===r.A.seed&&r.A_povtor.startId!==r.A.startId
    &&/Тебя вызвали/.test(r.B_stroka)&&r.B.seed===r.A.seed&&!!r.B.startId&&/вызов/i.test(r.B_itog);
  console.log(ok?'ОК':'ПЛОХО',JSON.stringify(r));await br.close();process.exit(ok?0:1)})().catch(e=>{console.log('ПЛОХО',e.message.split('\n')[0]);process.exit(1)});
