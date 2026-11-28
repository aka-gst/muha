// Экран поединка (Сергей 27.11 «нормальный интерфейс», Рот п.1–10): во время партии — доски обоих полей одной ширины и высоты (±2 px),
// «НА САЙТ» и «СДАТЬСЯ» одного размера, своего счёта игр в рамках не видно, прокрутки нет; после партии, где доска забита, —
// экранов конца игр в рамках 0 и в итоге сказано «доска забита». Без окна, без звука, ?test. Код 1 — плохо.
const {chromium}=require('playwright');const B=process.env.BASE||'http://127.0.0.1:4420/muha/';
const zhdat=async(pg,fn,ms)=>{const t0=Date.now();while(Date.now()-t0<ms){if(await pg.evaluate(fn))return true;await pg.waitForTimeout(200)}return false};
const ZAMER=game=>{const doska=game==='lines'?'#board':'.well',schet=game==='lines'?'.sidebar-top .meter':'.panel.stats';
  const vis=(w,e)=>{const s=w.getComputedStyle(e),r=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0};
  const pole=id=>{const f=document.getElementById(id),fr=f.getBoundingClientRect(),k=fr.width/f.offsetWidth,d=f.contentDocument,w=d.defaultView,b=d.querySelector(doska).getBoundingClientRect();
    return {w:Math.round(b.width*k),h:Math.round(b.height*k),schet:[...d.querySelectorAll(schet)].filter(e=>vis(w,e)).length}};
  const a=pole('fYou'),b=pole('fFly'),h=document.getElementById('home').getBoundingClientRect(),g=document.getElementById('go').getBoundingClientRect();
  // телефон стоя: поля не равны (Рот 28.11, п.5) — твоё крупнее; клетка твоего поля в Линиях — для пальца
  // 44 px на клетку поля 9×9 — 396 px, шире экрана 390: тогда требуем, чтобы твоя доска заняла всю ширину ячейки (≥95%) — больше некуда
  const tel=matchMedia('(max-aspect-ratio:1/1)').matches,kl=game==='lines'?Math.round(a.w/9):null,yach=document.querySelector('.slot.you').clientWidth,
    polnaya=a.w>=yach*.95;
  return {ty:a,muha:b,kletka:kl,ravny:tel?(a.w>b.w&&(kl===null||kl>=44||polnaya)):Math.abs(a.w-b.w)<=2&&Math.abs(a.h-b.h)<=2,schet_v_ramkah:a.schet+b.schet,vyhody:`${Math.round(h.width)}×${Math.round(h.height)} / ${Math.round(g.width)}×${Math.round(g.height)}`,
    vyhody_ravny:Math.abs(h.width-g.width)<=1&&Math.abs(h.height-g.height)<=1,prokrutka:document.documentElement.scrollHeight-innerHeight}};
// п.7ф свода: вертикальной прокрутки нет — ни у страницы, ни внутри окна итога
const SKROLL=()=>{const e=document.getElementById('end');return Math.max(document.scrollingElement.scrollHeight-innerHeight,e.open?e.scrollHeight-e.clientHeight:0)};
const KONEC=()=>['fYou','fFly'].flatMap(id=>{const d=document.getElementById(id).contentDocument,w=d.defaultView;
  return [...d.querySelectorAll('.overlay,.game-over,.over-art,.pause-screen')].filter(e=>{const s=w.getComputedStyle(e),r=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0}).map(e=>id+':'+(e.className||e.tagName))});
(async()=>{const br=await chromium.launch({headless:true,args:['--mute-audio']});let bad=0;
for(const game of ['lines','tetcolor'])for(const [w,h,t] of [[1512,860,false],[1280,720,false],[390,844,true],[844,390,true]]){
  const ctx=await br.newContext({viewport:{width:w,height:h},isMobile:t,hasTouch:t,locale:'ru-RU'});await ctx.addInitScript(()=>{try{localStorage.setItem('muha-lang','ru')}catch{}});
  const pg=await ctx.newPage();await pg.goto(`${B}?game=${game}&sila=obuchennaya&quiet&test`);await pg.waitForTimeout(2500);await pg.click('#play');
  await zhdat(pg,()=>document.body.classList.contains('playing'),25000);await pg.waitForTimeout(4000);
  await pg.waitForFunction(()=>['fYou','fFly'].every(id=>{const w=document.getElementById(id).contentDocument.querySelector('.well');return !w||!w.getAnimations().some(a=>a.playState==='running')}),null,{timeout:3000,polling:50}).catch(()=>{});
  const r=await pg.evaluate(ZAMER,game);if(process.env.OUT)await pg.screenshot({path:`${process.env.OUT}/ekran-${game}-${w}x${h}.png`});
  r.prokrutka=await pg.evaluate(SKROLL);const ok=r.ravny&&r.schet_v_ramkah===0&&r.vyhody_ravny&&r.prokrutka<=0;if(!ok)bad++;
  if(!ok){const D=require('os').homedir()+'/dev/___trash/muha-sboi',fs=require('fs');fs.mkdirSync(D,{recursive:true});const st=`${Date.now()}-ekran-${game}-${w}x${h}`;fs.writeFileSync(`${D}/${st}.json`,JSON.stringify(r,null,1));await pg.screenshot({path:`${D}/${st}.png`})}
  console.log(game,`${w}x${h}`,ok?'ОК':'ПЛОХО',JSON.stringify(r));
  // конец: Линии, бот забивает свою доску пустыми ходами → экранов конца игр в рамках быть не должно
  if(game==='lines'){
    while(await pg.evaluate(()=>document.body.classList.contains('playing')&&!document.body.classList.contains('youdone'))){
      await pg.evaluate(()=>{const st=document.getElementById('fYou').contentWindow.__flyLines?.state();if(!st||st.locked)return;const f=st.board;
        // ход в соседнюю клетку: короткая анимация — доска забивается раньше минуты
        for(let y=0;y<9;y++)for(let x=0;x<9;x++){if(f[y][x]===null||f[y][x]>6)continue;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const tx=x+dx,ty=y+dy;if(tx>=0&&ty>=0&&tx<9&&ty<9&&f[ty][tx]===null){document.getElementById('fYou').contentWindow.__flyLines.move([x,y],[tx,ty]);return}}}});
      await pg.waitForTimeout(250)}
    await zhdat(pg,()=>document.getElementById('end').open,90000);await pg.waitForTimeout(800);
    const k=await pg.evaluate(KONEC),det=await pg.evaluate(()=>document.getElementById('detail')?.textContent||'');
    if(process.env.OUT)await pg.screenshot({path:`${process.env.OUT}/itog-${w}x${h}.png`});
    // поля после партии не закрыты окном итога: доски целиком над ним
    const nad=await pg.evaluate(()=>{const e=document.getElementById('end').getBoundingClientRect();return ['fYou','fFly'].every(id=>{const f=document.getElementById(id),fr=f.getBoundingClientRect(),k=fr.width/f.offsetWidth,
      b=f.contentDocument.querySelector('#board').getBoundingClientRect();return fr.top+b.bottom*k<=e.top+1})});
    const sk=SKROLL;const pr1=await pg.evaluate(sk);
    await pg.click('#povtorBtn');await pg.waitForTimeout(1500);const pr2=await pg.evaluate(sk),glavnaya=await pg.evaluate(()=>{const b=document.getElementById('again').getBoundingClientRect();return b.height>=44&&b.bottom<=innerHeight});
    const ok2=k.length===0&&/твоя доска забита/.test(det)&&nad&&pr1<=0&&pr2<=0&&glavnaya;if(!ok2){const D=require('os').homedir()+'/dev/___trash/muha-sboi';require('fs').mkdirSync(D,{recursive:true});await pg.screenshot({path:`${D}/${Date.now()}-ekran-konec-${game}-${w}x${h}.png`})}if(!ok2)bad++;console.log('  конец',ok2?'ОК':'ПЛОХО',JSON.stringify({ekrany_konca:k,detail:det,doski_nad_itogom:nad,skroll_itog:pr1,skroll_povtor:pr2,eshchyo_raz_v_povtore:glavnaya}))}
  if(game==='tetcolor'){pg.once('dialog',d=>d.accept());await pg.click('#go');await zhdat(pg,()=>document.getElementById('end').open,30000);await pg.waitForTimeout(800);
    const k=await pg.evaluate(KONEC),pr1=await pg.evaluate(SKROLL);await pg.click('#povtorBtn');await pg.waitForTimeout(1500);const pr2=await pg.evaluate(SKROLL);
    const ok2=k.length===0&&pr1<=0&&pr2<=0;if(!ok2){const D=require('os').homedir()+'/dev/___trash/muha-sboi';require('fs').mkdirSync(D,{recursive:true});await pg.screenshot({path:`${D}/${Date.now()}-ekran-konec-${game}-${w}x${h}.png`})}if(!ok2)bad++;console.log('  итог',ok2?'ОК':'ПЛОХО',JSON.stringify({ekrany_konca:k,skroll_itog:pr1,skroll_povtor:pr2}))}
  await ctx.close()}
await br.close();process.exit(bad?1:0)})().catch(e=>{console.log('ПЛОХО',e.message.split('\n')[0]);process.exit(1)});
