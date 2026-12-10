// «Вырасти свою муху» — проверка главного риска плана (docs/plan-vyrasti-muhu.md, п.2 и п.4) до любого интерфейса:
// растёт ли новорождённая, если учится подражанием на ходах учителя за несколько поединков (по 30 ходов — минута человека).
// Учитель «сильный» — полностью обученная муха (заместитель человека, который играет осмысленно); контроль — учитель со случайными ходами.
// Подражание: на каждом ходе учителя ученица видит все законные ходы; выбранный — цель 1, 5 случайных других — цель 0 (learn(code, цель − value)).
// Сила — медиана очков поединка судьи (judge/muha-sim flyGame) на ZYOREN (60) зёрнах 960000…, как у уровней (там 200).
// Запуск: node tools/podrazhanie.mjs [lines|tetcolor] [ходов_за_поединок=30] [точки=1,3,5,10,20]
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const {MBFly,fromData,wFromB64}=await import(path.join(ROOT,'web/muha/mb-fly.mjs'));
const N=await import(path.join(ROOT,'web/muha/mb-noses.mjs'));const sim=await import(path.join(ROOT,'judge/muha-sim.mjs'));
const D=JSON.parse(fs.readFileSync(path.join(ROOT,'web/muha/mb-data.json'),'utf8'));
const ZYOREN=+(process.env.ZYOREN||60);const igra=process.argv[2]||'lines',HODOV=+(process.argv[3]||30),TOCHKI=(process.argv[4]||'1,3,5,10,20').split(',').map(Number);
const mb=fromData(D.circuit),NOS=igra==='tetcolor'?N.TET:N.LINES,mk=igra==='tetcolor'?N.makeTetNose:N.makeLinesNose;
const sila=w=>{const v=[];for(let s=960000;s<960000+ZYOREN;s++)v.push(sim.flyGame(igra,{w},s).score);v.sort((a,b)=>a-b);return v[v.length>>1]};
const uchitel=new MBFly(mb,{channels:NOS.channels,seed:3});uchitel.w=wFromB64(D.games[igra].weights);
function vyrastit(sluchaynyy,zerno){const uch=new MBFly(mb,{channels:NOS.channels,seed:zerno}),g=mk(),R=uch.R,out=[];let p=0;
  for(const t of TOCHKI){while(p<t){p++;g.reset(500000+zerno*1000+p);
      for(let h=0;h<HODOV;h++){const c=g.candidates();if(!c.length)break;
        let i;if(sluchaynyy)i=Math.floor(R()*c.length);else{const vs=c.map(x=>uchitel.value(uchitel.code(x.channels)));i=vs.indexOf(Math.max(...vs))}
        const dr=[i];for(let q=0;q<5&&c.length>1;q++){let j;do j=Math.floor(R()*c.length);while(j===i);dr.push(j)}for(const j of dr){const a=uch.code(c[j].channels);uch.learn(a,(j===i?1:0)-uch.value(a))}if(g.pick(i).done)break}}
    out.push({poedinkov:t,sila:sila(uch.w)})}return out}
const t0=Date.now(),rez={igra,hodov:HODOV,novorozhdennaya:sila(new MBFly(mb,{channels:NOS.channels,seed:1}).w),uchitel:sila(uchitel.w),silnyy:[],sluchaynyy:[]};
for(const z of (process.env.UCHENITSY||"1,2,3").split(",").map(Number)){rez.silnyy.push(vyrastit(false,z));rez.sluchaynyy.push(vyrastit(true,z));console.error(z,JSON.stringify(rez.silnyy.at(-1)),JSON.stringify(rez.sluchaynyy.at(-1)))}
rez.sek=Math.round((Date.now()-t0)/1000);console.log(JSON.stringify(rez));
