// Мысли мухи (разбор Fable 27.11, п.7): за 15 с партии строка под её полем — слова о выбранном ходе (без «мс»), разные,
// каждая кончается «из N … выбрала этот» или «бросила монетку». Без окна, без звука, ?test. Код 1 — плохо.
const {chromium}=require('playwright');const B=process.env.BASE||'http://127.0.0.1:4420/muha/';
(async()=>{const br=await chromium.launch({headless:true,args:['--mute-audio']});let bad=0;
for(const g of ['lines','tetcolor']){const ctx=await br.newContext({viewport:{width:1512,height:860},locale:'ru-RU'});await ctx.addInitScript(()=>{try{localStorage.setItem('muha-lang','ru')}catch{}});
  const pg=await ctx.newPage();await pg.goto(`${B}?game=${g}&sila=obuchennaya&quiet&test`);await pg.waitForTimeout(2500);await pg.click('#play');
  const vse=new Set();for(let i=0;i<50;i++){await pg.waitForTimeout(300);const s=await pg.evaluate(()=>document.getElementById('think').textContent);if(s)vse.add(s)}
  const mysli=[...vse].filter(s=>!/ждёт|доигрывает/.test(s)),zhargon=mysli.filter(s=>/\bмс\b|оценила/.test(s)),forma=mysli.filter(s=>!/выбрала этот|бросила монетку/.test(s));
  const ok=mysli.length>=3&&!zhargon.length&&!forma.length;if(!ok)bad++;
  console.log(g,ok?'ОК':'ПЛОХО',`разных ${mysli.length}`,JSON.stringify(mysli.slice(0,6)));await ctx.close()}
await br.close();process.exit(bad?1:0)})();
