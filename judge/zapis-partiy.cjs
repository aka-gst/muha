/* Партии в НАСТОЯЩЕЙ игре (стенд с ветками muha-zerno) → журнал, счёт и доска игры → судья переигрывает.
   Совпасть обязаны счёт и доска в каждой партии. Ходы случайные законные (зерно ходов своё), в Линиях
   иногда откат, в Тетколоре часть троек ложится сама по тяготению и двигается на лету.
   Без окна и без звука: --mute-audio, ?quiet.
   Запуск: NODE_PATH=$(npm root -g) GAME=lines N=40 MOVES=25 PAR=8 node judge/zapis-partiy.cjs */
const {chromium}=require('playwright');const path=require('path');
const GAME=process.env.GAME||'lines',N=+(process.env.N||20),MOVES=+(process.env.MOVES||25),PAR=+(process.env.PAR||6),BASE=process.env.BASE||'http://127.0.0.1:4410';
const J=require(path.join(__dirname,GAME==='lines'?'lines.cjs':'tetcolor.cjs'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function one(br,seed){const ctx=await br.newContext({viewport:{width:1280,height:860}});const pg=await ctx.newPage();
  await pg.goto(`${BASE}/${GAME}/?fly=ty&seed=${seed}&quiet&test`);
  const hook=GAME==='lines'?'__flyLines':'__flyTetcolor';
  await pg.waitForFunction(h=>!!window[h],hook,{timeout:20000});await sleep(500);
  await pg.evaluate(h=>window[h].start(),hook);await sleep(900);
  let r=(seed*2654435761)>>>0;const rand=()=>{r^=r<<13;r>>>=0;r^=r>>>17;r^=r<<5;r>>>=0;return r/4294967296};
  for(let i=0;i<MOVES;i++){
    if(GAME==='lines'){
      const st=await pg.evaluate(()=>__flyLines.state());if(st.gameOver)break;
      if(i>2&&rand()<.08){await pg.evaluate(()=>document.getElementById('undo').click());await sleep(300);continue}
      const opts=[];for(let y=0;y<9;y++)for(let x=0;x<9;x++){const v=st.board[y][x];if(v===null||v===9)continue;for(let ty=0;ty<9;ty++)for(let tx=0;tx<9;tx++)if(st.board[ty][tx]===null)opts.push([x,y,tx,ty])}
      // ходы с путём; чаще — те, что собирают линию (иначе очки почти не начисляются и проверка их не задевает)
      const legal=opts.filter(([x,y,tx,ty])=>J.findPath(st.board,[x,y],[tx,ty]));
      const scoring=legal.filter(([x,y,tx,ty])=>{const b=st.board.map(r=>r.slice());b[ty][tx]=b[y][x];b[y][x]=null;return J.matches(b).size>0});
      for(let t=0;t<40;t++){const pool=scoring.length&&rand()<.85?scoring:legal;const m=pool[Math.floor(rand()*pool.length)];const before=st.turns;
        await pg.evaluate(m=>__flyLines.move([m[0],m[1]],[m[2],m[3]]),m);
        for(let w=0;w<80;w++){if(!(await pg.evaluate(()=>__flyLines.state().locked)))break;await sleep(50)}
        if((await pg.evaluate(()=>__flyLines.state().turns))>before)break}
      await sleep(250);
    }else{
      const st=await pg.evaluate(()=>__flyTetcolor.state());if(st.gameOver)break;
      for(let w=0;w<60;w++){const s=await pg.evaluate(()=>__flyTetcolor.state());if(s.gameOver||(!s.resolving&&s.running))break;await sleep(50)}
      const k=Math.floor(rand()*3),d=Math.floor(rand()*7)-3,natural=rand()<.25;
      for(let c=0;c<k;c++){await pg.evaluate(()=>__flyTetcolor.cycle());await sleep(40)}
      for(let m=0;m<Math.abs(d);m++){await pg.evaluate(s=>__flyTetcolor.move(s),Math.sign(d));await sleep(natural?400:40)}
      const p0=(await pg.evaluate(()=>__flyTetcolor.state())).pieces;
      if(!natural)await pg.evaluate(()=>__flyTetcolor.hardDrop());
      for(let w=0;w<200;w++){const s=await pg.evaluate(()=>__flyTetcolor.state());if(s.gameOver||(s.pieces>p0&&!s.resolving))break;await sleep(50)}
    }
  }
  await sleep(GAME==='lines'?1500:900);
  const out=await pg.evaluate(h=>{const s=window[h].state();return {score:s.score,board:s.board,log:window[h].log(),seed:window[h].seed,gameOver:s.gameOver}},hook);
  await ctx.close();const j=J.judge(seed,out.log);
  const same=j.ok&&j.score===out.score&&JSON.stringify(j.board)===JSON.stringify(out.board);
  return {seed,ходов:out.log.length,откатов:out.log.filter(m=>m[0]==='u').length,игра:out.score,судья:j.score,ok:j.ok,доска_та_же:j.ok&&JSON.stringify(j.board)===JSON.stringify(out.board),совпало:same,причина:j.reason||'',зерно_в_игре:out.seed};
}
(async()=>{const br=await chromium.launch({args:['--mute-audio']});const seeds=Array.from({length:N},(_,i)=>(+(process.env.SEED0||7000))+i*7919);const res=[];
  for(let i=0;i<seeds.length;i+=PAR){const part=await Promise.all(seeds.slice(i,i+PAR).map(s=>one(br,s).catch(e=>({seed:s,ошибка:String(e).slice(0,200)}))));for(const r of part){res.push(r);console.log(JSON.stringify(r))}}
  await br.close();const ok=res.filter(r=>r.совпало).length;console.log(`ИТОГ ${GAME}: совпало ${ok} из ${res.length}; ходов всего ${res.reduce((s,r)=>s+(r.ходов||0),0)}`);process.exit(ok===res.length?0:1)})();
