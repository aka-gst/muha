// Игрок «путь налёта»: шар → LC4/LPLC2 глаза (пуассон, частота по угловому размеру) → LIF-подграф → рулевые DN.
// Ручное (как в fruitfly-lab): вход по стороне глаза (бинокулярная зона ±6°), внутри глаза ретинотопии нет;
// руль = Σспайков DN_L − Σ DN_R за тик (50 мс), задано до прогона: перевес левых → шаг влево.
// Порог руля — из одной развёртки по азимуту, одинаковой процедурой для настоящего и перемешанного подграфа.
import {LIF} from './path.mjs';
export const TICK_MS=50;
export function lcRates(p,disks,out){out.fill(0);let L=0,R=0;
  for(const d of disks){const r=150*Math.max(0,Math.min(1,(d.r-2)/20));if(d.az<6)L=Math.max(L,r);if(d.az>-6)R=Math.max(R,r)}
  p.src.forEach((k,j)=>{out[k]=p.srcSide[j]==='L'?L:R});return out}
export class PathPlayer{
  constructor(p,{seed=1,thr=null,eyeOff=null}={}){this.p=p;this.eyeOff=eyeOff;this.lif=new LIF(p,{seed});this.buf=new Float32Array(p.n);this.thr=thr;this.lastSteer=0;
    this.dnL=p.dn.filter((k,j)=>p.dnSide[j]==='L');this.dnR=p.dn.filter((k,j)=>p.dnSide[j]==='R')}
  reset(){this.lif.reset()}
  steerFor(disks){const L=this.lif;lcRates(this.p,disks,this.buf);if(this.eyeOff)this.p.src.forEach((k,j)=>{if(this.p.srcSide[j]===this.eyeOff)this.buf[k]=0});L.rate.set(this.buf);const c0L=this.dnL.reduce((s,k)=>s+L.count[k],0),c0R=this.dnR.reduce((s,k)=>s+L.count[k],0);
    L.run(TICK_MS);const s=(this.dnL.reduce((s,k)=>s+L.count[k],0)-c0L)-(this.dnR.reduce((s,k)=>s+L.count[k],0)-c0R);this.lastSteer=s;return s}
  // калибровка: шар 15° неподвижно на азимутах −60…60, по 10 тиков; порог = половина среднего |руль| по ненулевым тикам (минимум 1)
  calibrate(){const vals=[];for(const az of [-60,-40,-20,-8,8,20,40,60]){this.reset();for(let t=0;t<10;t++){const s=this.steerFor([{az,el:0,r:15}]);if(s)vals.push(Math.abs(s))}}
    this.thr=vals.length?Math.max(1,0.5*vals.reduce((a,b)=>a+b,0)/vals.length):1;this.calib={nonzero:vals.length,thr:this.thr};return this.calib}
  choose(game){const s=this.steerFor(game.view().disks);return s>=this.thr?0:s<=-this.thr?2:1}
}
