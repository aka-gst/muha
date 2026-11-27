// Запуск (стенд 4420 поднят): NODE_PATH=$(npm root -g) [BASE=…/muha/] [EXTRA=1 — ещё 4 размера] [GAMES=lines] node tools/kontrol-vida.cjs
// Прогон проверки вида на 2 размерах × 2 игры × ru/en, во время партии (до звонка). Без окна, --mute-audio.
const {chromium}=require('playwright');const {proverit}=require('./vid-ramok.cjs');
(async()=>{const br=await chromium.launch({args:['--mute-audio']});let vse=0,plohih=0;
for(const [w,h,t] of [[390,844,true],[1512,860,false],...(process.env.EXTRA?[[844,390,true],[360,740,true],[1000,600,false],[2000,1100,false]]:[])])for(const game of (process.env.GAMES||'lines,tetcolor').split(','))for(const lg of ['ru','en']){
 const ctx=await br.newContext({viewport:{width:w,height:h},hasTouch:t,isMobile:t,locale:lg==='en'?'en-US':'ru-RU'});await ctx.addInitScript(l=>{try{localStorage.setItem('muha-lang',l)}catch{}},lg);
 const pg=await ctx.newPage();await pg.goto(`${process.env.BASE||'http://127.0.0.1:4420/muha/'}?game=${game}&quiet&test`);await pg.waitForTimeout(3500);await pg.click('#play');await pg.waitForTimeout(5000);
 await pg.waitForFunction(()=>['fYou','fFly'].every(id=>!document.getElementById(id).contentDocument.querySelector('.well.quake,.well.quake-b')),null,{timeout:3000,polling:50}).catch(()=>{});
 // плохой замер подтверждаем повтором через 0,7 с: разовый сбой — замер в момент перестройки его страницы, не вид
 let rr=await proverit(pg,game);if(rr.some(r=>!r.ok)){await pg.waitForTimeout(700);rr=await proverit(pg,game)}
 for(const r of rr){vse++;if(!r.ok)plohih++;console.log(`${game} ${w}x${h} ${lg} ${r.ramka} ${r.ok?'ОК':'ПЛОХО'} доска ${r.доска} пусто ${r.пустая_доля} (верх ${r.полоса_сверху}/низ ${r.полоса_снизу}, бока ${r.поля_слева_справа}) ${r.beda.join('; ')}`)}
 const vy=await pg.evaluate(()=>window.__vylez||[]);if(vy.length)console.log('  вылезало:',vy.length,vy.slice(0,4).join(' ; '));await ctx.close()}
console.log(`итог: плохих ${plohih} из ${vse}`);await br.close()})();
