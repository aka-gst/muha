// Исходы: ОК (0) · ПЛОХО (1) — игра сломана · НЕ ДОШЛО (2) — жадный игрок проверки не обыграл новорождённую за 6 партий.
// Уровни обученной (Сергей 27.11, Рот 28.11): «Обученная» выбирается сразу (замка нет); под ней уровни с подписью «N партий · ~очки»,
// очки строго по возрастанию; выбор уровня — в шапке партии «ур. k»; победа над новорождённой (настоящая партия в Линиях) →
// в итоге «Попробуй обученную · уровень 1», «Ещё раз» играет против неё. Без окна, без звука, ?test. Код 1 — плохо.
const {chromium}=require('playwright');const B=process.env.BASE||'http://127.0.0.1:4420/muha/';
const zhdat=async(pg,fn,ms)=>{const t0=Date.now();while(Date.now()-t0<ms){if(await pg.evaluate(fn))return true;await pg.waitForTimeout(200)}return false};
const HOD=()=>{const st=document.getElementById('fYou').contentWindow.__flyLines?.state();if(!st||st.locked||!st.started)return null;const f=st.board;
  const put=(a,b)=>{const q=[a],seen=new Set([a+'']);while(q.length){const [x,y]=q.shift();if(x===b[0]&&y===b[1])return true;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>8||ny>8||seen.has(nx+','+ny)||f[ny][nx]!==null)continue;seen.add(nx+','+ny);q.push([nx,ny])}}return false};
  let best=null,bs=-1;for(let y=0;y<9;y++)for(let x=0;x<9;x++){const v=f[y][x];if(v===null||v>6)continue;for(let ty=0;ty<9;ty++)for(let tx=0;tx<9;tx++){if(f[ty][tx]!==null||!put([x,y],[tx,ty]))continue;
    let sc=0;for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]){let n=1;for(const sg of [1,-1]){let cx=tx+dx*sg,cy=ty+dy*sg;while(cx>=0&&cy>=0&&cx<9&&cy<9&&!(cx===x&&cy===y)&&f[cy][cx]===v){n++;cx+=dx*sg;cy+=dy*sg}}sc=Math.max(sc,n>=5?100:n)}
    if(sc>bs){bs=sc;best=[y*9+x,ty*9+tx]}}}return best};
(async()=>{const br=await chromium.launch({headless:true,args:['--mute-audio']});const r={};
for(const g of ['lines','tetcolor']){const ctx=await br.newContext({viewport:{width:1512,height:860},locale:'ru-RU'});await ctx.addInitScript(()=>{try{localStorage.setItem('muha-lang','ru')}catch{}});
  const pg=await ctx.newPage();await pg.goto(`${B}?game=${g}&quiet&test`);await pg.waitForTimeout(2500);
  await pg.click('.sila button[data-s="obuchennaya"]');await pg.waitForTimeout(800);
  r[g]=await pg.evaluate(()=>({vybrana:document.querySelector('.sila button[data-s="obuchennaya"]').getAttribute('aria-checked'),
    urovni:[...document.querySelectorAll('#urovni button')].map(b=>b.textContent.trim()),vybran:[...document.querySelectorAll('#urovni button')].findIndex(b=>b.getAttribute('aria-checked')==='true')+1}));
  const och=r[g].urovni.map(s=>+((s.match(/~([\d\s ]+)/)||[])[1]||'').replace(/\D/g,''));r[g].ochki=och;r[g].po_vozrastaniyu=och.every((v,i)=>i===0||v>och[i-1]);
  await pg.locator('#urovni button').first().click();await pg.waitForTimeout(800);await pg.click('#play');await zhdat(pg,()=>document.body.classList.contains('playing'),25000);
  r[g].shapka=await pg.evaluate(()=>document.getElementById('flyLbl').textContent);pg.once('dialog',d=>d.accept());await pg.click('#go');await zhdat(pg,()=>document.getElementById('end').open,30000);await ctx.close()}
// победа над новорождённой → предложение уровня 1
const ctx=await br.newContext({viewport:{width:1512,height:860},locale:'ru-RU'});await ctx.addInitScript(()=>{try{localStorage.setItem('muha-lang','ru')}catch{}});const pg=await ctx.newPage();
r.popytok=0;r.vyigral=false;for(let p=1;p<=6;p++){r.popytok=p;await pg.goto(`${B}?game=lines&sila=novorozhdennaya&quiet&test`);await pg.waitForTimeout(2500);await pg.click('#play');await zhdat(pg,()=>document.body.classList.contains('playing'),25000);const fr=pg.frameLocator('#fYou');
  while(await pg.evaluate(()=>document.body.classList.contains('playing')&&!document.body.classList.contains('youdone'))){const m=await pg.evaluate(HOD);if(m){try{await fr.locator('.cell').nth(m[0]).click({timeout:1500});await pg.waitForTimeout(120);await fr.locator('.cell').nth(m[1]).click({timeout:1500})}catch{}}await pg.waitForTimeout(700)}
  await zhdat(pg,()=>document.getElementById('end').open,90000);r.itog=await pg.evaluate(()=>document.getElementById('itY').textContent+':'+document.getElementById('itF').textContent+' · '+document.getElementById('nehvat').textContent);
  const w=/^(\d+):(\d+)/.exec(r.itog);if(w&&+w[1]>+w[2]){r.vyigral=true;break}}
// измеритель не дошёл до предмета (6 партий без победы) — это не поломка игры: код 2 «НЕ ДОШЛО», а не «ПЛОХО» (свод 7к, волна 3 10.12)
if(!r.vyigral){console.log('НЕ ДОШЛО',JSON.stringify(r));await br.close();process.exit(2)}
await pg.click('#again');await zhdat(pg,()=>document.body.classList.contains('playing'),25000);r.posle_eshchyo=await pg.evaluate(()=>document.getElementById('flyLbl').textContent);
const ok=['lines','tetcolor'].every(g=>r[g].vybrana==='true'&&r[g].urovni.length===(g==='lines'?3:2)&&r[g].po_vozrastaniyu&&/ур\. 1/.test(r[g].shapka))&&/Попробуй обученную · уровень 1/.test(r.itog)&&/обученная · ур\. 1/.test(r.posle_eshchyo);
console.log(ok?'ОК':'ПЛОХО',JSON.stringify(r));await br.close();process.exit(ok?0:1)})().catch(e=>{console.log('ПЛОХО',e.message.split('\n')[0]);process.exit(1)});
