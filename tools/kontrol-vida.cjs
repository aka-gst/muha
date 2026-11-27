// Запуск (стенд 4420 поднят): NODE_PATH=$(npm root -g) [BASE=…/muha/] [EXTRA=1 — ещё 4 размера] [GAMES=lines] node tools/kontrol-vida.cjs
// Прогон проверки вида на 2 размерах × 2 игры × ru/en, во время партии (до звонка). Без окна, --mute-audio.
const {chromium}=require('playwright');const {proverit}=require('./vid-ramok.cjs');
(async()=>{const br=await chromium.launch({args:['--mute-audio']});let vse=0,plohih=0;
for(const [w,h,t] of [[390,844,true],[1512,860,false],...(process.env.EXTRA?[[844,390,true],[360,740,true],[1000,600,false],[2000,1100,false]]:[])])for(const game of (process.env.GAMES||'lines,tetcolor').split(','))for(const lg of ['ru','en']){
 const ctx=await br.newContext({viewport:{width:w,height:h},hasTouch:t,isMobile:t,locale:lg==='en'?'en-US':'ru-RU'});await ctx.addInitScript(l=>{try{localStorage.setItem('muha-lang',l)}catch{}},lg);
 const pg=await ctx.newPage();await pg.goto(`${process.env.BASE||'http://127.0.0.1:4420/muha/'}?game=${game}&quiet&test`);await pg.waitForTimeout(3500);await pg.click('#play');await pg.waitForTimeout(5000);
 await pg.waitForFunction(()=>['fYou','fFly'].every(id=>!document.getElementById(id).contentDocument.querySelector('.well.quake,.well.quake-b')),null,{timeout:3000,polling:50}).catch(()=>{});
 // плохой замер подтверждаем повтором через 0,7 с: разовый сбой — замер в момент перестройки его страницы, не вид
 // ждать конца анимаций стакана (тряска .quake — его принятый эффект; класс снимается раньше, чем кончается анимация)
 await pg.waitForFunction(()=>['fYou','fFly'].every(id=>{const d=document.getElementById(id).contentDocument;const w=d.querySelector('.well');return !w||!w.getAnimations().some(a=>a.playState==='running')}),null,{timeout:3000,polling:50}).catch(()=>{});
 const rr=await proverit(pg,game);
 if(rr.some(r=>!r.ok)){ // улики плохого замера: что не так, состояние рамок, кадр
   const D=process.env.SBOI||require('os').homedir()+'/dev/___trash/muha-sboi',fs=require('fs');fs.mkdirSync(D,{recursive:true});const st=Date.now()+'-'+game+'-'+w+'x'+h+'-'+lg;
   const ramki=await pg.evaluate(()=>['fYou','fFly'].map(id=>{const f=document.getElementById(id);return {id,razmer:f.dataset.razmer,scale:f.dataset.scale,chast:f.dataset.chast}}));
   fs.writeFileSync(`${D}/${st}.json`,JSON.stringify({beda:rr.filter(r=>!r.ok),ramki},null,1));await pg.screenshot({path:`${D}/${st}.png`});console.log('  улики',`${D}/${st}.*`)}
 for(const r of rr){vse++;if(!r.ok)plohih++;console.log(`${game} ${w}x${h} ${lg} ${r.ramka} ${r.ok?'ОК':'ПЛОХО'} доска ${r.доска} пусто ${r.пустая_доля} (верх ${r.полоса_сверху}/низ ${r.полоса_снизу}, бока ${r.поля_слева_справа}) ${r.beda.join('; ')}`)}
 const vy=await pg.evaluate(()=>window.__vylez||[]);if(vy.length)console.log('  вылезало:',vy.length,vy.slice(0,4).join(' ; '));await ctx.close()}
console.log(`итог: плохих ${plohih} из ${vse}`);await br.close()})();
