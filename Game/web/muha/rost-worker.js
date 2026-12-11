// «Вырасти свою муху» (11.12): муха учится на твоём экране — партии подряд, тот же playMB и те же учебные зёрна, что у уровней
// (10000+N, lr .05, γ .95, ε .05). Каждые OCENKA партий — замер силы тем же числом, что у поединка: очки за FLY_MOVES ходов
// без учёбы на 6 постоянных раскладах 960000… (Node 11.12: обученная 200 = proof 200, новорождённая 0 = 0; Тетколор 1229 ≈ 1254).
// Сообщения: {cmd:'rost', game, w?(Float32Array), partiy} → {type:'ocenka', partiy, sila, w} и {type:'partiya', partiy, ochki}; {cmd:'stop'}; {cmd:'pokaz'} → после ближайшей партии {type:'pokaz', partiy, kadry:[{board,score,linii}], ochki}.
import {fromData,MBFly,playMB} from './mb-fly.mjs?v=2';import {makeTetNose,makeLinesNose,TET,LINES} from './mb-noses.mjs?v=3';
import {FLY_MOVES} from './duel-core.mjs';
const OCENKA={lines:10,tetcolor:3},ZYORNA=[960000,960001,960002,960003,960004,960005];
let idyot=false,pokaz=false;
onmessage=async e=>{const m=e.data||{};if(m.cmd==='stop'){idyot=false;return}if(m.cmd==='pokaz'){pokaz=true;return}if(m.cmd!=='rost'||idyot)return;idyot=true;
  try{const d=await (await fetch(new URL('./mb-data.json?v='+(m.v||3),import.meta.url))).json();const mb=fromData(d.circuit);
    const tet=m.game==='tetcolor',N=tet?TET:LINES,g=tet?makeTetNose():makeLinesNose(),fly=new MBFly(mb,{channels:N.channels,seed:7});
    if(m.w&&m.w.length===fly.w.length)fly.w=new Float32Array(m.w);
    const ocenka=()=>{const v=ZYORNA.map(s=>playMB(g,fly,s,{maxMoves:FLY_MOVES[m.game]}).score);return v.reduce((a,b)=>a+b,0)/v.length};
    let p=m.partiy||0;if(!p)postMessage({type:'ocenka',partiy:0,sila:ocenka(),w:fly.w.slice()});
    while(idyot){const r=playMB(g,fly,10000+(++p),{train:true,maxMoves:300});postMessage({type:'partiya',partiy:p,ochki:r.score});
      if(p%OCENKA[m.game]===0)postMessage({type:'ocenka',partiy:p,sila:ocenka(),w:fly.w.slice()});
      if(pokaz){pokaz=false;let kadry=[];// партия-показ: та же минута поединка (FLY_MOVES ходов), без учёбы, доска после каждого хода
        const gw={...g,reset(s){g.reset(s);kadry=[g.doska()]},pick(i){const o=g.pick(i);kadry.push(g.doska());return o}};
        const r2=playMB(gw,fly,970000+p,{maxMoves:FLY_MOVES[m.game]});postMessage({type:'pokaz',partiy:p,kadry,ochki:r2.score})}
      await new Promise(r=>setTimeout(r,0))}// уступить очереди — иначе 'stop' не дойдёт
  }catch(err){postMessage({type:'oshibka',text:String(err&&err.message||err)})}idyot=false};
