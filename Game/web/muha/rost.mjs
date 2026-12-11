// «Вырасти свою муху» (11.12, Рот: «открытый режим, где видно, как твоя муха учится и побеждает»).
// Образцы: Creatures (1996) — живой мозг, который растишь сам и к которому возвращаешься; MarI/O — рост виден кривой, а не словами.
// Муха учится в фоне (rost-worker.js), график — очки поединка за минуту по партиям, линии — уровни других мух (mb-ui urovniIgry).
// Хранение только в этом браузере: localStorage 'muha-moya:<игра>' = {partiy, w(base64), hist:[[партия, сила]], vehi:[k]}.
import {wToB64,wFromB64} from './mb-fly.mjs?v=2';import {loadMB,urovniIgry,gameKey} from './mb-ui.mjs?v=7';import {t} from './i18n.mjs?v=24';import {track} from './tablitsa.mjs?v=6';
// Лестница — средние очки уровней на ТЕХ ЖЕ 6 раскладах, что меряет воркер (tools/rost-lestnica.mjs, 11.12); partiy — сколько учились уровни.
const LESTNICA={lines:[{k:1,s:91.7,partiy:100},{k:2,s:222.5,partiy:300},{k:3,s:226.7,partiy:700,polnaya:true}],tetcolor:[{k:1,s:921.3,partiy:1},{k:2,s:1177,partiy:500,polnaya:true}]};
const $=id=>document.getElementById(id),KEY=g=>`muha-moya:${gameKey(g)}`;
export function moya(game){try{const v=JSON.parse(localStorage.getItem(KEY(game))||'null');return v&&typeof v.partiy==='number'?v:null}catch{return null}}
export function moyVes(game){const v=moya(game);return v&&v.w?wFromB64(v.w):null}
export function moyaSila(game){const h=moya(game)?.hist||[];return h.length?Math.round(h.slice(-3).reduce((a,x)=>a+x[1],0)/Math.min(3,h.length)):null}
function sokhranit(game,v){try{localStorage.setItem(KEY(game),JSON.stringify(v))}catch{}}
let W=null,R=null,NZ=null;// R — состояние открытого экрана
export async function otkryt(game,{naBoy}={}){await loadMB();const u=LESTNICA[gameKey(game)];
  R={game,u,v:moya(game)||{partiy:0,w:null,hist:[],vehi:[]},idyot:false,posl:null,naBoy};
  $('rostZag').textContent=t('rostZag',t(gameKey(game)==='tetcolor'?'tetcolor':'lines'));$('rost').hidden=false;document.body.classList.add('rostOtkryt');
  track('muha-rost',{igra:gameKey(game),partiy:R.v.partiy});stat();risovat();if(!R.v.partiy)pusk()}
function zakryt(){stop();$('rost').hidden=true;document.body.classList.remove('rostOtkryt');NZ?.()}
function pusk(){if(!R||R.idyot)return;R.idyot=true;W=new Worker(new URL('./rost-worker.js?v=1',import.meta.url),{type:'module'});
  W.onmessage=e=>prinyat(e.data);W.onerror=()=>{R.oshibka=true;stop();stat()};
  W.postMessage({cmd:'rost',game:gameKey(R.game),partiy:R.v.partiy,w:R.v.w?wFromB64(R.v.w):null});stat()}
function stop(){if(W){W.postMessage({cmd:'stop'});const w=W;setTimeout(()=>w.terminate(),300);W=null}if(R){R.idyot=false;stat()}}
function smooth(h){const z=h.slice(-3);return z.length?z.reduce((a,x)=>a+x[1],0)/z.length:0}
function prinyat(m){if(!R)return;
  if(m.type==='partiya'){R.posl=m;R.v.partiy=Math.max(R.v.partiy,m.partiy);stat();return}
  if(m.type==='oshibka'){R.oshibka=true;stop();return}
  if(m.type!=='ocenka')return;const v=R.v;v.partiy=m.partiy;if(!v.hist.length||v.hist.at(-1)[0]!==m.partiy)v.hist.push([m.partiy,m.sila]);
  if(v.hist.length>400)v.hist=v.hist.filter((x,i)=>i%2===0||i>v.hist.length-50);v.w=wToB64(m.w);
  const s=smooth(v.hist);for(const x of R.u)if(s>=x.s&&!v.vehi.includes(x.k)){v.vehi.push(x.k);veha(x)}
  sokhranit(R.game,v);stat();risovat()}
function veha(x){const el=$('rostVeha');el.textContent=x.polnaya?t('rostVehaPoln'):t('rostVeha',x.k);el.hidden=false;el.classList.remove('vspyshka');void el.offsetWidth;el.classList.add('vspyshka');
  track('muha-rost-veha',{igra:gameKey(R.game),uroven:x.k,partiy:R.v.partiy});clearTimeout(R.tv);R.tv=setTimeout(()=>{el.hidden=true},4200)}
function stat(){if(!R)return;const v=R.v,s=v.hist.length?Math.round(smooth(v.hist)):null,sled=R.u.find(x=>!v.vehi.includes(x.k));
  $('rostStat').textContent=R.oshibka?t('rostOshibka'):t('rostStat',v.partiy,s);
  $('rostPodskaz').textContent=R.posl&&R.idyot?t('rostPartiya',R.posl.partiy,R.posl.ochki)+(sled?' · '+t('rostSled',sled.k,sled.s,sled.polnaya):''):
    v.partiy?(sled?t('rostSled',sled.k,sled.s,sled.polnaya):t('rostVsyo')):t('rostNachalo');
  $('rostPusk').textContent=R.idyot?t('rostPauza'):t(v.partiy?'rostDalshe':'rostPusk');$('rostBoy').disabled=!v.partiy;$('rostZanovo').disabled=!v.partiy||R.idyot}
function risovat(){if(!R)return;const c=$('rostCanvas'),box=c.parentElement.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);
  const Wd=Math.max(200,box.width),Ht=Math.max(120,box.height);c.width=Wd*dpr;c.height=Ht*dpr;c.style.width=Wd+'px';c.style.height=Ht+'px';
  const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,Wd,Ht);
  const h=R.v.hist,top=Math.max(R.u.at(-1).s*1.15,...h.map(x=>x[1]),1),xmax=Math.max(gameKey(R.game)==='tetcolor'?30:200,(h.at(-1)?.[0]||0)*1.1);
  g.font='600 11px system-ui';const metki=[];for(const x of R.u){const tx=(R.v.vehi.includes(x.k)?'✓ ':'')+(x.polnaya?t('rostLiniyaPoln'):t('urKor',x.k))+' · '+Math.round(x.s);
    const pr=metki.at(-1);if(pr&&Math.abs(x.s-pr.s)<top*0.06){pr.tx=pr.tx+' ≈ '+tx.replace(/^✓ /,'');pr.got=pr.got&&R.v.vehi.includes(x.k);pr.s2=x.s}else metki.push({s:x.s,tx,got:R.v.vehi.includes(x.k)})}
  const L=8,Rp=Math.min(Wd*.45,12+Math.max(...metki.map(m=>g.measureText(m.tx).width))),T=14,B=22,X=p=>L+(Wd-L-Rp)*p/xmax,Y=s=>T+(Ht-T-B)*(1-s/top);
  g.font='600 11px system-ui';g.textBaseline='middle';
  for(const x of R.u){const y=Y(x.s),got=R.v.vehi.includes(x.k);g.strokeStyle=got?'#42ffb066':'#ffffff2e';g.setLineDash([5,5]);g.beginPath();g.moveTo(L,y);g.lineTo(Wd-Rp+4,y);g.stroke()}
  g.setLineDash([]);for(const m of metki){g.fillStyle=m.got?'#42ffb0':'#c9c3dd';const y=Y(m.s2?(m.s+m.s2)/2:m.s);
    if(g.measureText(m.tx).width+12>Rp){g.textAlign='right';g.fillText(m.tx,Wd-6,y-11);g.textAlign='left'}else g.fillText(m.tx,Wd-Rp+8,y)}
  g.fillStyle='#8f88a8';g.textBaseline='alphabetic';g.fillText(t('rostOs'),L,Ht-6);
  if(!h.length)return;g.strokeStyle='#ff6b8a';g.lineWidth=2.5;g.shadowColor='#ff2bd6';g.shadowBlur=10;g.beginPath();
  h.forEach((x,i)=>{const sm=smooth(h.slice(0,i+1));i?g.lineTo(X(x[0]),Y(sm)):g.moveTo(X(x[0]),Y(sm))});g.stroke();g.shadowBlur=0;
  const p=h.at(-1),cx=X(p[0]),cy=Y(smooth(h));g.fillStyle='#fff';g.beginPath();g.arc(cx,cy,4.5,0,7);g.fill();g.strokeStyle='#ff6b8a';g.lineWidth=2;g.beginPath();g.arc(cx,cy,9,0,7);g.stroke()}
export function podklyuchit({naBoy,naZakrytie}){NZ=naZakrytie;
  $('rostNazad').onclick=zakryt;$('rostPusk').onclick=()=>R?.idyot?stop():pusk();
  $('rostBoy').onclick=()=>{const g=R.game;zakryt();naBoy(g)};
  $('rostZanovo').onclick=()=>{if(!R||!confirm(t('rostZanovoQ')))return;R.v={partiy:0,w:null,hist:[],vehi:[]};try{localStorage.removeItem(KEY(R.game))}catch{}R.posl=null;stat();risovat()};
  addEventListener('resize',()=>{if(R&&!$('rost').hidden)risovat()});
  document.addEventListener('visibilitychange',()=>{if(!R||$('rost').hidden)return;if(document.hidden&&R.idyot){R.pauzaSkrytie=true;stop()}else if(!document.hidden&&R.pauzaSkrytie){R.pauzaSkrytie=false;pusk()}});
  addEventListener('pagehide',()=>stop())}
window.__rost={state:()=>R&&{partiy:R.v.partiy,idyot:R.idyot,hist:R.v.hist.length,vehi:R.v.vehi.slice(),sila:R.v.hist.length?smooth(R.v.hist):null}};
