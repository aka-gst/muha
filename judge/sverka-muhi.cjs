/* Живой поединок (стенд, без окна и звука) против сервера: муха на странице обязана набрать ровно столько,
   сколько judge/muha-sim.mjs насчитал для того же зерна и той же силы, и тем же журналом. Журнал человека
   судья обязан принять и насчитать тот же счёт, что показала его игра.
   Запуск: NODE_PATH=$(npm root -g) GAME=tetcolor SILA=obuchennaya N=4 PAR=4 node judge/sverka-muhi.cjs */
const {chromium}=require('playwright');const path=require('path');const {execFileSync}=require('child_process');
const GAME=process.env.GAME||'lines',SILA=process.env.SILA||'obuchennaya',N=+(process.env.N||4),PAR=+(process.env.PAR||4),BASE=process.env.BASE||'http://127.0.0.1:4410';
const J=require(path.join(__dirname,GAME==='lines'?'lines.cjs':'tetcolor.cjs'));
function server(seed){return JSON.parse(execFileSync('node',['-e',`import(${JSON.stringify(path.join(__dirname,'muha-sim.mjs'))}).then(m=>console.log(JSON.stringify(m.flyGame(${JSON.stringify(GAME)},${JSON.stringify(SILA)},${seed}))))`]).toString())}
async function one(br,seed){const ctx=await br.newContext({viewport:{width:1512,height:860}});const pg=await ctx.newPage();
  // SILA: novorozhdennaya | obuchennaya | obuchennaya:k (уровень) — на странице это ?sila=…&uroven=k
  const [sila,ur]=SILA.split(':');
  await pg.goto(`${BASE}/muha/?game=${GAME}&sila=${sila}${ur?'&uroven='+ur:''}&seed=${seed}&quiet&test`);
  await pg.waitForFunction(()=>!document.getElementById('play').disabled,null,{timeout:20000});await pg.waitForTimeout(2500);
  await pg.click('#play');
  // человек: пара случайных ходов в первые секунды, чтобы журнал человека был не пустым
  await pg.waitForTimeout(2500);
  for(let i=0;i<6;i++){await pg.evaluate(g=>{const f=document.getElementById('fYou').contentWindow;
    if(g==='lines'){const st=f.__flyLines.state();for(let y=0;y<9;y++)for(let x=0;x<9;x++){const v=st.board[y][x];if(v===null||v===9)continue;for(let ty=8;ty>=0;ty--)for(let tx=0;tx<9;tx++)if(st.board[ty][tx]===null){f.__flyLines.move([x,y],[tx,ty]);return}}}
    else{const h=f.__flyTetcolor;h.move(Math.random()<.5?-1:1);h.hardDrop()}},GAME);await pg.waitForTimeout(GAME==='lines'?2500:900)}
  await pg.waitForFunction(()=>window.__duelReport,null,{timeout:150000});
  const r=await pg.evaluate(()=>window.__duelReport);await ctx.close();
  const s=server(seed),jy=J.judge(seed,r.youLog);
  let razn=-1;for(let i=0;i<Math.max(r.flyLog.length,s.log.length);i++)if(JSON.stringify(r.flyLog[i])!==JSON.stringify(s.log[i])){razn=i;break}
  if(razn>=0&&process.env.RAZN)console.log('первое расхождение, ход',razn,'стр',JSON.stringify(r.flyLog[razn]),'серв',JSON.stringify(s.log[razn]),'стр-1',JSON.stringify(r.flyLog[razn-1]),'серв-1',JSON.stringify(s.log[razn-1]));
  return {seed,троек_в_игре:r.flyPieces,муха_стр:r.fly,муха_серв:s.score,ходов_стр:r.flyLog.length,ходов_серв:s.moves,журнал_мухи_тот_же:JSON.stringify(r.flyLog)===JSON.stringify(s.log),
    ты_стр:r.you,ты_судья:jy.score,судья_принял:jy.ok,причина:jy.reason||'',совпало:r.fly===s.score&&JSON.stringify(r.flyLog)===JSON.stringify(s.log)&&jy.ok&&jy.score===r.you}}
(async()=>{const br=await chromium.launch({args:['--mute-audio']});const seeds=Array.from({length:N},(_,i)=>(+(process.env.SEED0||31000))+i*104729);const res=[];
  for(let i=0;i<seeds.length;i+=PAR){const part=await Promise.all(seeds.slice(i,i+PAR).map(s=>one(br,s).catch(e=>({seed:s,ошибка:String(e).slice(0,300)}))));for(const r of part){res.push(r);console.log(JSON.stringify(r))}}
  await br.close();const ok=res.filter(r=>r.совпало).length;console.log(`ИТОГ ${GAME} ${SILA}: совпало ${ok} из ${res.length}`);process.exit(ok===res.length?0:1)})();
