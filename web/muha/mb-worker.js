// Фоновая учёба грибовидного тела «с нуля у тебя на глазах»: партии подряд на учебных зёрнах,
// веса KC→MBON уходят на страницу раз в 0,7 с — муха в поединке ходит текущими.
import {fromData,MBFly,playMB} from './mb-fly.mjs?v=2';import {makeTetNose,makeLinesNose,TET,LINES} from './mb-noses.mjs?v=2';
onmessage=async e=>{const m=e.data||{};if(m.cmd!=='train')return;
  const d=await (await fetch(new URL('./mb-data.json?v='+(m.v||1),import.meta.url))).json();const mb=fromData(d.circuit);
  const tet=m.game==='tetcolor',N=tet?TET:LINES,g=tet?makeTetNose():makeLinesNose(),fly=new MBFly(mb,{channels:N.channels,seed:(Math.random()*1e9)>>>0});
  const t0=performance.now();let ep=0,last=0,scores=[];postMessage({type:'mbw',w:fly.w,episode:0,elapsed:0});
  while(performance.now()-t0<(m.ms||55000)){const r=playMB(g,fly,500000+ep,{train:true,maxMoves:300});ep++;scores.push(r.score);
    const t=performance.now();if(t-last>700){last=t;postMessage({type:'mbw',w:fly.w.slice(),episode:ep,elapsed:t-t0,scores:scores.splice(0)})}}
  postMessage({type:'mbw',w:fly.w.slice(),episode:ep,elapsed:performance.now()-t0,scores,done:true});
};
