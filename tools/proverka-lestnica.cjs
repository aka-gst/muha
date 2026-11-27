// Лестница мух (разбор Fable 27.11, п.3): в чистом браузере выбрана новорождённая, обученная под замком и не выбирается;
// победа над новорождённой (настоящая партия в Линиях, клики по клеткам) открывает обученную и выбирает её. Без окна, без звука, ?test.
const {chromium}=require('playwright');const B=process.env.BASE||'http://127.0.0.1:4420/muha/';
const zhdat=async(pg,fn,ms)=>{const t0=Date.now();while(Date.now()-t0<ms){if(await pg.evaluate(fn))return true;await pg.waitForTimeout(200)}return false};
const vybor=pg=>pg.evaluate(()=>[...document.querySelectorAll('.sila button')].map(b=>`${b.dataset.s}:${b.getAttribute('aria-checked')==='true'?'выбрана':'-'}${b.classList.contains('zamok')?':замок':''}`).join(' '));
// ход: сперва собирающий пятёрку, иначе любой законный (доска — из его игры, клик — настоящий)
const HOD=()=>{const st=document.getElementById('fYou').contentWindow.__flyLines?.state();if(!st||st.locked||!st.started)return null;const f=st.board;
  const put=(a,b)=>{const q=[a],seen=new Set([a+'']);while(q.length){const [x,y]=q.shift();if(x===b[0]&&y===b[1])return true;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>8||ny>8||seen.has(nx+','+ny)||f[ny][nx]!==null)continue;seen.add(nx+','+ny);q.push([nx,ny])}}return false};
  const ryad=(v,tx,ty,fx,fy)=>{for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]){let n=1;for(const sg of [1,-1]){let cx=tx+dx*sg,cy=ty+dy*sg;while(cx>=0&&cy>=0&&cx<9&&cy<9&&!(cx===fx&&cy===fy)&&f[cy][cx]===v){n++;cx+=dx*sg;cy+=dy*sg}}if(n>=5)return n}return 0};
  let best=null,bs=-1;for(let y=0;y<9;y++)for(let x=0;x<9;x++){const v=f[y][x];if(v===null||v>6)continue;for(let ty=0;ty<9;ty++)for(let tx=0;tx<9;tx++){if(f[ty][tx]!==null||!put([x,y],[tx,ty]))continue;
    // оценка: сколько своих рядом по линиям (жадно копим ряды)
    let sc=ryad(v,tx,ty,x,y)*100;for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]])for(const sg of [1,-1]){let cx=tx+dx*sg,cy=ty+dy*sg;while(cx>=0&&cy>=0&&cx<9&&cy<9&&!(cx===x&&cy===y)&&f[cy][cx]===v){sc++;cx+=dx*sg;cy+=dy*sg}}
    if(sc>bs){bs=sc;best=[y*9+x,ty*9+tx]}}}return best};
(async()=>{const br=await chromium.launch({headless:true,args:['--mute-audio']});const ctx=await br.newContext({viewport:{width:1512,height:860},locale:'ru-RU'});
  await ctx.addInitScript(()=>{try{localStorage.setItem('muha-lang','ru')}catch{}});const pg=await ctx.newPage();
  await pg.goto(`${B}?game=lines&quiet&test`);await pg.waitForTimeout(2500);const r={сначала:await vybor(pg)};
  await pg.locator('.sila button[data-s="obuchennaya"]').click({force:true});await pg.waitForTimeout(400);r.нажала_обученную=await vybor(pg);r.подсказка=await pg.evaluate(()=>document.getElementById('startHint').textContent);
  // бот может проиграть новорождённой (она тоже набирает очки) — тогда ещё партия, до трёх; открывает только победа
  for(let popytka=1;popytka<=3;popytka++){r.popytok=popytka;
  await pg.click('#play');await zhdat(pg,()=>document.body.classList.contains('playing'),20000);const fr=pg.frameLocator('#fYou');
  while(await pg.evaluate(()=>document.body.classList.contains('playing')&&!document.body.classList.contains('youdone'))){const m=await pg.evaluate(HOD);
    if(m){try{await fr.locator('.cell').nth(m[0]).click({timeout:1500});await pg.waitForTimeout(120);await fr.locator('.cell').nth(m[1]).click({timeout:1500})}catch{}}await pg.waitForTimeout(700)}
  await zhdat(pg,()=>document.getElementById('end').open,90000);
  r.итог=await pg.evaluate(()=>document.getElementById('itY').textContent+':'+document.getElementById('itF').textContent+' · '+document.getElementById('nehvat').textContent);
  await pg.click('#close');await pg.waitForTimeout(1500);r.после=await vybor(pg);
  const w=/^(\d+):(\d+)/.exec(r.итог);if(w&&+w[1]>+w[2])break;
  if(!/obuchennaya:-:замок/.test(r.после)){r.открыла_без_победы=true;break}}
  const won=/^(\d+):(\d+)/.exec(r.итог),pobeda=won&&+won[1]>+won[2];
  const ok=r.сначала==='novorozhdennaya:выбрана obuchennaya:-:замок'&&r.нажала_обученную===r.сначала&&!!r.подсказка&&pobeda&&/открыта/.test(r.итог)&&r.после==='novorozhdennaya:- obuchennaya:выбрана';
  console.log(ok?'ОК':'ПЛОХО',JSON.stringify(r));await br.close();process.exit(ok?0:1)})();
