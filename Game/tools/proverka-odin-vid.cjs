// Линии в поединке: вид поля и фон у мухи — те же, что у тебя (6 партий). BASE=…/muha/ — другой стенд. Код 1 — плохо.
const {chromium}=require('playwright');(async()=>{const br=await chromium.launch({headless:true,args:['--mute-audio']});let bad=0;const B=process.env.BASE||'http://127.0.0.1:4420/muha/';
for(let i=0;i<6;i++){const pg=await br.newPage({viewport:{width:1512,height:860}});await pg.goto(B+'?game=lines&quiet&test');await pg.waitForTimeout(2000);await pg.click('#play');
 await pg.waitForFunction(()=>document.body.classList.contains('playing'),null,{timeout:25000});await pg.waitForTimeout(800);
 const r=await pg.evaluate(()=>['fYou','fFly'].map(id=>{const d=document.getElementById(id).contentDocument.body.dataset;return d.boardStyle+'/'+d.backStyle}));if(r[0]!==r[1])bad++;console.log(r.join(' | '));await pg.close()}
console.log(bad?'ПЛОХО '+bad:'ОК');await br.close();process.exit(bad?1:0)})();
