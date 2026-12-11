// Запуск (стенд 4420): NODE_PATH=$(npm root -g) [BASE=…/muha/] [G=tetcolor] node tools/start-proverka.cjs — кадры 1512/390 в OUT
// Стартовый экран «Арена»: 6 размеров × RU/EN. Первый экран без прокрутки, ИГРАТЬ целиком в нём и ≥56, кнопок <44 нет,
// ничего не вылезает за край, пустых прямоугольников >15% экрана нет; ИГРАТЬ запускает партию (body.playing), шапка до/после.
const {chromium}=require('playwright');const OUT=process.env.HOME+'/dev/___trash/muha-poedinok-2026-11-21/start';const B=process.env.BASE||'http://127.0.0.1:4420/muha/';
(async()=>{const br=await chromium.launch({args:['--mute-audio']});let plohih=0;
for(const [w,h,t] of [[1512,860,false],[390,844,true],[844,390,true],[360,740,true],[1000,600,false],[2000,1100,false]])for(const lg of ['ru','en']){
 const ctx=await br.newContext({viewport:{width:w,height:h},hasTouch:t,isMobile:t,deviceScaleFactor:t?3:1,locale:lg==='en'?'en-US':'ru-RU'});await ctx.addInitScript(l=>{try{localStorage.setItem('muha-lang',l)}catch{}},lg);
 try{
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>{if(!/React error #418/.test(e.message))errs.push(e.message.slice(0,80))});await pg.goto(`${B}?quiet&test&game=${process.env.G||'lines'}`);await pg.waitForTimeout(2500);await pg.waitForFunction(()=>document.fonts.status==='loaded'&&!document.getElementById('play').disabled,null,{timeout:15000}).catch(()=>{});if(process.env.REZHIM==='arena'){await pg.click('#gArena');await pg.waitForTimeout(800)}
 const m=await pg.evaluate(()=>{const vis=e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0&&!e.closest('dialog')};
   const p=document.getElementById('play').getBoundingClientRect();
   const melkie=[...document.querySelectorAll('button,a,summary')].filter(vis).filter(e=>{const r=e.getBoundingClientRect();return r.height<44||r.width<44}).map(e=>(e.id||e.textContent.trim()).slice(0,14)+' '+Math.round(e.getBoundingClientRect().width)+'×'+Math.round(e.getBoundingClientRect().height));
   const za=[...document.querySelectorAll('#start *,.bar *')].filter(vis).filter(e=>{const r=e.getBoundingClientRect();return r.right>innerWidth+1||r.bottom>innerHeight+1||r.left<-1}).map(e=>(e.id||e.className||e.tagName).toString().slice(0,20));
   const vylez=[...document.querySelectorAll('#start .card')].filter(vis).filter(c=>{const cr=c.getBoundingClientRect();return c.scrollWidth>c.clientWidth+1||[...c.querySelectorAll('h3,p')].filter(vis).some(x=>{const r=document.createRange();r.selectNodeContents(x);const q=r.getBoundingClientRect();return q.right>cr.right+1||q.left<cr.left-1||q.top<cr.top-1||q.bottom>cr.bottom+1})}).map(c=>c.id||c.dataset.s);
   // слово, разорванное переносом: у слова больше одной строки (Рот 27.11: «Новорождён-ная»)
   const rvan=[...document.querySelectorAll('#start .card h3')].filter(vis).flatMap(h=>{const out=[];const w=document.createTreeWalker(h,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){const re=/\S+/g;let m;while(m=re.exec(n.data)){const r=document.createRange();r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);const lines=new Set([...r.getClientRects()].map(x=>Math.round(x.top)));if(lines.size>1)out.push(m[0])}}return out});
   const shapka=[...document.querySelectorAll('.bar > *')].filter(vis).map(e=>e.id||e.className);
   // самый большой пустой прямоугольник (сетка 16 px; «пусто» — в точке только фон экрана/контейнер)
   const S=16,C=Math.ceil(innerWidth/S),R=Math.ceil(innerHeight/S),art=/oblozhka/.test(getComputedStyle(document.querySelector('.start')).backgroundImage),kont=e=>{if(!e)return true;if(e.closest('.prev,.play,.ic,.bars,.ava,img,video,summary,.vsmark'))return false;
     if(art&&e.closest('.vs'))return false;// 11.12: зона героя над выбором — это арт фоном старта, а не пустота (засчитываем, только если арт стоит)
     if([...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return false;return true};
   const hgt=new Array(C).fill(0);let best=0;for(let y=0;y<R;y++){for(let x=0;x<C;x++)hgt[x]=kont(document.elementFromPoint(x*S+S/2,y*S+S/2))?hgt[x]+1:0;
     const st=[];for(let x=0;x<=C;x++){const hh=x<C?hgt[x]:0;let s0=x;while(st.length&&st[st.length-1][1]>=hh){const [i,v]=st.pop();best=Math.max(best,v*(x-i));s0=i}st.push([s0,hh])}}
   return {прокрутка:Math.max(document.documentElement.scrollHeight-innerHeight,document.documentElement.scrollWidth-innerWidth),играть:`${Math.round(p.height)} низ ${Math.round(p.bottom)}/${innerHeight}`,ok_играть:p.bottom<=innerHeight&&p.top>=0&&p.height>=56,
     мелкие:melkie,за_краем:[...new Set(za)].slice(0,5),шапка:shapka,пусто:Math.round(best/(C*R)*100),вылезает:vylez,разорвано:rvan,таблица:[...document.querySelectorAll('#startTopList li')].map(l=>l.textContent).slice(0,3),сила:[...document.querySelectorAll('.silaP')].map(p=>p.textContent),правило:document.getElementById('ruleText').textContent}});
 const bad=[];if(m.прокрутка>0)bad.push('прокрутка');if(!m.ok_играть)bad.push('ИГРАТЬ не в экране');if(m.мелкие.length)bad.push('мелкие '+m.мелкие.join(','));if(m.за_краем.length)bad.push('за краем '+m.за_краем.join(','));if(m.пусто>15)bad.push(`пусто ${m.пусто}%`);if(m.вылезает.length)bad.push('текст за карточкой '+m.вылезает.join(','));if(m.разорвано.length)bad.push('слово разорвано '+m.разорвано.join(','));if(errs.length)bad.push('ошибки '+errs.join('|'));
 if([1512,390].includes(w))await pg.screenshot({path:`${OUT}/start-${w}x${h}-${lg}.png`});
 // нажатие ИГРАТЬ → партия идёт, шапка показывает счёт/часы/СДАТЬСЯ
 if(process.env.REZHIM!=='arena'){ // в режиме арены ИГРАТЬ уводит на /muha/arena/ — это проверяет proverka-arena
 await pg.click('#play');let poshla=false;for(let i=0;i<40;i++){if(await pg.evaluate(()=>document.body.classList.contains('playing'))){poshla=true;break}await pg.waitForTimeout(250)}
 const shapka2=await pg.evaluate(()=>[...document.querySelectorAll('.bar > *')].filter(e=>getComputedStyle(e).display!=='none').map(e=>e.id||e.className));
 const startVidno=await pg.evaluate(()=>getComputedStyle(document.getElementById('start')).display!=='none');
 if(!poshla)bad.push('ИГРАТЬ не запустил');if(startVidno)bad.push('старт-экран виден в партии');
 }
 if(bad.length)plohih++;console.log(`${w}x${h} ${lg} ${bad.length?'ПЛОХО: '+bad.join('; '):'ОК'} | ИГРАТЬ ${m.играть} пусто ${m.пусто}% | шапка до [${m.шапка}] | сила ${JSON.stringify(m.сила)} | топ ${JSON.stringify(m.таблица)}`);
 }catch(e){plohih++;const D=process.env.SBOI||require('os').homedir()+'/dev/___trash/muha-sboi',fs=require('fs');fs.mkdirSync(D,{recursive:true});const st=Date.now()+'-start-'+w+'x'+h+'-'+lg;
   fs.writeFileSync(`${D}/${st}.txt`,String(e.stack||e));try{const p=ctx.pages()[0];if(p)await p.screenshot({path:`${D}/${st}.png`})}catch{}
   console.log(`${w}x${h} ${lg} СБОЙ ПРОВЕРКИ: ${e.message.split('\n')[0]} → улики ${D}/${st}.*`)}
 await ctx.close()}
console.log('итог: плохих',plohih,'из 12');await br.close()})();
