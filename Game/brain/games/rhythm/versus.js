(function(){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const audio=document.getElementById('gameAudio'),canvas=document.getElementById('rhythmCanvas'),ctx=canvas.getContext('2d');
const ui={ps:document.getElementById('playerScore'),pa:document.getElementById('playerAcc'),pc:document.getElementById('playerCombo'),fs:document.getElementById('flyScore'),fa:document.getElementById('flyAcc'),skill:document.getElementById('flySkill'),gate:document.getElementById('flyboxGate')};
const colors=['#48c8ff','#75ef8a','#ffd65d','#ff5d96']; const keys=['KeyA','KeyS','KeyD','KeyF'];
let notes=[],prepared=false,started=false,lastFrame=0,particles=[],flash=[0,0],resultText=['',''],flyVisualLane=1;
const state={player:{score:0,combo:0,maxCombo:0,judged:0,value:0,hits:0,miss:0},fly:{score:0,combo:0,maxCombo:0,judged:0,value:0,hits:0,miss:0}};
function resetSide(s){Object.assign(s,{score:0,combo:0,maxCombo:0,judged:0,value:0,hits:0,miss:0})}
function parseBeatmap(text){const p=text.split('[HitObjects]')[1]||'';return p.split(/\r?\n/).map(x=>x.trim()).filter(x=>/^\d+,/.test(x)).map((line,i)=>{const a=line.split(','),x=+a[0],time=+a[2];return{id:i,lane:clamp(Math.floor(x/128),0,3),time,p:false,f:false}}).filter(n=>Number.isFinite(n.time)).sort((a,b)=>a.time-b.time)}
async function prepare(){if(prepared)return true;const t=await fetch('beatmap.osu',{cache:'no-store'}).then(r=>r.text());notes=parseBeatmap(t);prepared=notes.length>0;return prepared}
function now(){return (audio.currentTime||0)*1000}
function accuracy(s){return s.judged?s.value/(s.judged*320):0}
function skill(){const a=accuracy(state.fly),maturity=clamp(state.fly.judged/105,0,1);return a*maturity}
function judgment(abs){if(abs<=28)return['MAX',320,1];if(abs<=62)return['300',300,.82];if(abs<=105)return['100',100,.48];if(abs<=150)return['50',50,.18];return['MISS',0,-1]}
function burst(side,lane,label){flash[side]=1;resultText[side]=label;const w=canvas.width/2,cx=side*w+(lane+.5)*(w*.62/4)+w*.19,cy=canvas.height*.82;for(let i=0;i<11;i++)particles.push({x:cx,y:cy,vx:(Math.random()-.5)*170,vy:-40-Math.random()*130,life:.45+Math.random()*.25,c:colors[lane]})}
function apply(which,lane,source='human'){
 if(which==='fly') flyVisualLane=clamp(lane,0,3);
 const t=now(),flag=which==='player'?'p':'f',s=state[which]; let best=null,bestAbs=1e9;
 for(const n of notes){if(n[flag]||n.lane!==lane)continue;const d=t-n.time,a=Math.abs(d);if(a<bestAbs){bestAbs=a;best=n}if(n.time>t+170)break}
 if(!best||bestAbs>165){s.combo=0;return{judgment:'GHOST',reward:-.3,success:false,delta:null,lane}}
 best[flag]=true;const [label,val,reward]=judgment(bestAbs);s.judged++;s.value+=val;s.score+=Math.round(val*(1+Math.min(4,s.combo/25)));if(val){s.hits++;s.combo++;s.maxCombo=Math.max(s.maxCombo,s.combo)}else{s.miss++;s.combo=0}burst(which==='player'?0:1,lane,label);return{judgment:label,reward,success:val>0,delta:t-best.time,lane,value:val}
}
function markMisses(){const t=now();for(const n of notes){if(n.time>t-165)break;for(const [which,flag,side] of [['player','p',0],['fly','f',1]])if(!n[flag]){n[flag]=true;const s=state[which];s.judged++;s.miss++;s.combo=0;resultText[side]='MISS'}}}
function nearestFly(){const t=now();let best=null;for(const n of notes){if(n.f)continue;const delta=n.time-t;if(delta<-160)continue;if(delta>170)break;if(!best||Math.abs(delta)<Math.abs(best.delta))best={id:n.id,lane:n.lane,delta};}return best}
function snapshot(){return{isPlaying:started&&!audio.paused&&!audio.ended,ended:audio.ended,time:now(),player:{...state.player,accuracy:accuracy(state.player)},fly:{...state.fly,accuracy:accuracy(state.fly),skill:skill()},total:notes.length}}
function reset(){audio.pause();audio.currentTime=0;for(const n of notes){n.p=false;n.f=false}resetSide(state.player);resetSide(state.fly);started=false;resultText=['',''];particles.length=0;updateUI()}
async function start(){await prepare();try{await audio.play();started=true;ui.gate.classList.add('hidden');return true}catch(e){ui.gate.classList.remove('hidden');return false}}
function updateUI(){ui.ps.textContent=state.player.score.toLocaleString('ru-RU');ui.pa.textContent=Math.round(accuracy(state.player)*100)+'%';ui.pc.textContent=state.player.combo;ui.fs.textContent=state.fly.score.toLocaleString('ru-RU');ui.fa.textContent=Math.round(accuracy(state.fly)*100)+'%';ui.skill.textContent=Math.round(skill()*100)+'%'}
function resize(){const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(2,Math.floor(r.width*d));canvas.height=Math.max(2,Math.floor(r.height*d));ctx.setTransform(1,0,0,1,0,0)}
function highway(side,t){const W=canvas.width,H=canvas.height,half=W/2,left=side*half+half*.1,right=(side+1)*half-half*.1,top=H*.07,hit=H*.82,cx=(left+right)/2,topWidth=(right-left)*.32;
 ctx.save();ctx.beginPath();ctx.rect(side*half,0,half,H);ctx.clip();ctx.beginPath();ctx.moveTo(cx-topWidth/2,top);ctx.lineTo(cx+topWidth/2,top);ctx.lineTo(right,H);ctx.lineTo(left,H);ctx.closePath();const g=ctx.createLinearGradient(0,top,0,H);g.addColorStop(0,'#0b1323');g.addColorStop(1,side?'#190b20':'#071a22');ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='#4b5f7538';ctx.lineWidth=2;ctx.stroke();
 for(let i=1;i<4;i++){const xb=cx-topWidth/2+topWidth*i/4,xe=left+(right-left)*i/4;ctx.beginPath();ctx.moveTo(xb,top);ctx.lineTo(xe,H);ctx.strokeStyle='#94a8bd35';ctx.stroke()}
 ctx.strokeStyle=side?'#ff5d96':'#48c8ff';ctx.lineWidth=4;ctx.shadowBlur=15;ctx.shadowColor=ctx.strokeStyle;ctx.beginPath();ctx.moveTo(left+(right-left)*.01,hit);ctx.lineTo(right-(right-left)*.01,hit);ctx.stroke();ctx.shadowBlur=0;
 const travel=1650;for(const n of notes){const flag=side?'f':'p';if(n[flag])continue;const delta=n.time-t;if(delta>travel||delta<-170)continue;const p=1-delta/travel,y=top+(hit-top)*p;const perspective=(y-top)/(H-top),topL=cx-topWidth/2,topR=cx+topWidth/2,L=topL+(left-topL)*perspective,R=topR+(right-topR)*perspective,laneW=(R-L)/4,x=L+(n.lane+.5)*laneW,w=Math.max(8,laneW*.72),h=Math.max(5,8+perspective*14);ctx.fillStyle=colors[n.lane];ctx.shadowBlur=12;ctx.shadowColor=colors[n.lane];roundRect(ctx,x-w/2,y-h/2,w,h,Math.min(8,h/2));ctx.fill();ctx.shadowBlur=0}
 ctx.font=`800 ${Math.max(12,H*.026)}px system-ui`;ctx.textAlign='center';ctx.fillStyle=side?'#ff92c1':'#80e1ff';ctx.fillText(side?'МУХА':'ТЫ',cx,H*.045);
 if(side){const perspective=(hit-top)/(H-top),topL=cx-topWidth/2,topR=cx+topWidth/2,L=topL+(left-topL)*perspective,R=topR+(right-topR)*perspective,laneW=(R-L)/4,fx=L+(flyVisualLane+.5)*laneW;ctx.save();ctx.translate(fx,hit+34);ctx.fillStyle='#ff77b8';ctx.shadowBlur=14;ctx.shadowColor='#ff4d9e';ctx.beginPath();ctx.ellipse(0,0,13,8,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ff315d';for(const ex of [-5,5]){ctx.beginPath();ctx.arc(ex,-2,3.2,0,Math.PI*2);ctx.fill()}ctx.fillStyle='#bfefff99';ctx.beginPath();ctx.ellipse(-12,-7,10,4,-.35,0,Math.PI*2);ctx.ellipse(12,-7,10,4,.35,0,Math.PI*2);ctx.fill();ctx.restore()}
 ctx.font=`900 ${Math.max(11,H*.03)}px ui-monospace`;ctx.fillStyle='#fff';ctx.globalAlpha=.85;ctx.fillText(resultText[side]||'',cx,H*.73);ctx.restore();
}
function roundRect(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function render(ts){requestAnimationFrame(render);const dt=Math.min(.04,(ts-lastFrame)/1000||.016);lastFrame=ts;markMisses();updateUI();ctx.clearRect(0,0,canvas.width,canvas.height);const bg=ctx.createRadialGradient(canvas.width/2,canvas.height*.8,10,canvas.width/2,canvas.height*.8,canvas.width*.7);bg.addColorStop(0,'#22103e');bg.addColorStop(.5,'#07101b');bg.addColorStop(1,'#02040a');ctx.fillStyle=bg;ctx.fillRect(0,0,canvas.width,canvas.height);highway(0,now());highway(1,now());ctx.strokeStyle='#2f4358';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(canvas.width/2,0);ctx.lineTo(canvas.width/2,canvas.height);ctx.stroke();for(const p of particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=260*dt;if(p.life>0){ctx.globalAlpha=Math.max(0,p.life*1.7);ctx.fillStyle=p.c;ctx.fillRect(p.x,p.y,4,4)}}ctx.globalAlpha=1;particles=particles.filter(p=>p.life>0);flash[0]=Math.max(0,flash[0]-dt*4);flash[1]=Math.max(0,flash[1]-dt*4)}
addEventListener('resize',resize);addEventListener('keydown',e=>{const i=keys.indexOf(e.code);if(i>=0&&!e.repeat){e.preventDefault();apply('player',i)}});audio.addEventListener('ended',()=>{started=false});prepare().catch(()=>{});resize();requestAnimationFrame(render);
window.RhythmVsAPI={prepare,start,reset,snapshot,nearestFly,flyPress:lane=>apply('fly',lane,'ai'),playerPress:lane=>apply('player',lane,'human'),skill};
})();
