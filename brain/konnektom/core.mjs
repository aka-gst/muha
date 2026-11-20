// Ядро «мозг мухи»: знаковая rate-динамика на настоящем графе MaleCNS v1.0 (CC-BY 4.0,
// HHMI Janelia FlyEM / Cambridge LMB / Google). Работает и в Node, и в браузере/Worker.
// r_i ← r_i + α·(f(g·Σ_j s_j·w_ji·r_j + ext_i) − r_i),  f(v)=max(0,tanh(v−θ)).
// s_j — знак медиатора пресинапса (ACh+, ГАМК−, Glu−, His−, модуляторы 0), w_ji — число синапсов.
// Шаг событийный: распространяется только изменение Δr_j > eps, ток копится инкрементально.
// norm=true: вход клетки делится на её общее число входных синапсов (вклад = доля входа).
// Значения по умолчанию — из CALIBRATION.md (критерий без игры).
// classGain: [g_оптическая_доля, g_остальное] — множители к gain по классу клетки (вариант А, 21.11).
// gInh — множитель тормозящих синапсов (ГАМК/Glu/His), глобальный (вариант А, параметр 3).
export const DEFAULTS={gInh:1,classGain:null,gain:6,theta:0.2,alpha:0.5,eps:1e-3,norm:true,kappa:0,tauA:0.1};
// kappa>0: адаптация (утомление) a_i ← a_i + tauA·(r_i − a_i), вход уменьшается на kappa·a_i.
export function inNorm(g){if(g._inNorm)return g._inNorm;const t=new Float32Array(g.n);for(let e=0;e<g.m;e++)t[g.tg[e]]+=g.w[e];for(let i=0;i<g.n;i++)t[i]=t[i]>0?1/t[i]:0;g._inNorm=t;return t}

export function parseBundle(binU8,meta){
  const ab=binU8.buffer.slice(binU8.byteOffset,binU8.byteOffset+binU8.byteLength),h=new Uint32Array(ab,0,4);
  if(h[0]!==0x4b4f4e35)throw new Error('не бандл konnektom');
  const n=h[2],m=h[3];let o=16;
  const off=new Uint32Array(ab,o,n+1);o+=(n+1)*4;const tg=new Uint32Array(ab,o,m);o+=m*4;
  const w=new Uint16Array(ab,o,m);o+=m*2;const sign=new Int8Array(ab,o,n).slice();
  // фоторецептор кодирует ЗАТЕМНЕНИЕ; гистаминовый синапс R→L инвертирует знак — учтено инверсией кода (+1)
  for(const i of meta.groups.photo)sign[i]=1;
  return {n,m,off,tg,w,sign,meta};
}

// Перемешанный граф: перестановка всех целей (сохраняет исходящую и входящую степени, веса и знаки
// у источника), но разрывает проводку. Зерно — mulberry32.
export function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export function shuffled(g,seed){const r=rng(seed),tg=g.tg.slice();for(let i=tg.length-1;i>0;i--){const j=Math.floor(r()*(i+1)),t=tg[i];tg[i]=tg[j];tg[j]=t}return {...g,tg,shuffleSeed:seed}}
export function allExcitatory(g){const sign=g.sign.map(s=>s===0?0:1);return {...g,sign,allExc:true}}

// Хеш весов — для К6 (замороженное не меняется при обучении)
export function hashArr(a){const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let h=2166136261>>>0;for(let i=0;i<u.length;i+=7)h=Math.imul(h^u[i],16777619);return (h>>>0).toString(16)}

export class Brain{
  constructor(g,opt={}){
    this.g=g;this.p={...DEFAULTS,...opt};const n=g.n;
    this.r=new Float32Array(n);this.I=new Float32Array(n);this.ext=new Float32Array(n);
    this.dirty=new Uint8Array(n);this.queue=new Uint32Array(n);this.qn=0;
    this.a=new Float32Array(n);this.sensorOnly=new Uint8Array(n);for(const i of g.meta.groups.photo)this.sensorOnly[i]=1;
    this.silenced=new Uint8Array(n);this.nrm=this.p.norm?inNorm(g):null;
    this.gv=null;if(this.p.classGain){const c=g.meta.cls;this.gv=new Float32Array(n);for(let i=0;i<n;i++)this.gv[i]=this.p.classGain[c[i]]}
    this.wmod=null;   // множители весов отдельных связей (обучение KC→MBON): Map edgeIndex → множитель
    this.stats={updates:0,props:0};
  }
  reset(){this.r.fill(0);this.a.fill(0);this.I.fill(0);this.ext.fill(0);this.dirty.fill(0);this.qn=0}
  mark(i){if(!this.dirty[i]){this.dirty[i]=1;this.queue[this.qn++]=i}}
  setExt(i,v){if(this.ext[i]!==v){this.ext[i]=v;this.mark(i)}}
  silence(ix,on=true){for(const i of ix){this.silenced[i]=on?1:0;this.mark(i)}}
  // один такт динамики
  step(){
    const {gain,theta,alpha,eps,kappa,tauA}=this.p,A=this.a,{off,tg,w,sign}=this.g,r=this.r,I=this.I,ext=this.ext;
    const n0=this.qn,list=this.queue.slice(0,n0);this.qn=0;
    const dr=new Float32Array(n0);let k=0;
    for(let q=0;q<n0;q++){const i=list[q];this.dirty[i]=0;
      let target=0;if(!this.silenced[i]){const v=(this.sensorOnly[i]?0:(this.gv?this.gv[i]:gain)*I[i]*(this.nrm?this.nrm[i]:1))+ext[i]-theta-kappa*A[i];target=v>0?Math.tanh(v):0}
      if(kappa){const da=tauA*(r[i]-A[i]);A[i]+=da;if(Math.abs(da)>eps)this.mark(i)}
      const d=alpha*(target-r[i]);
      if(Math.abs(d)>eps){r[i]+=d;dr[q]=d;list[k]=i;dr[k++]=d;this.mark(i)} // не сошлось — снова в очередь
      else if(target!==r[i]&&Math.abs(target-r[i])<eps){const dd=target-r[i];r[i]=target;if(dd!==0){list[k]=i;dr[k++]=dd}}
    }
    this.stats.updates+=n0;
    const wm=this.wmod;
    for(let q=0;q<k;q++){const i=list[q],s=sign[i];if(!s)continue;const d=dr[q]*(s<0?s*this.p.gInh:s);
      for(let e=off[i],e1=off[i+1];e<e1;e++){const t=tg[e];let we=w[e];if(wm){const x=wm.get(e);if(x!==undefined)we*=x}I[t]+=d*we;this.mark(t)}
      this.stats.props+=off[i+1]-off[i];}
    return k;
  }
  run(steps){let a=0;for(let s=0;s<steps;s++)a=this.step();return a}
  activeCount(th=0.05){let c=0;for(let i=0;i<this.g.n;i++)if(this.r[i]>th)c++;return c}
  sum(ix){let s=0;for(const i of ix)s+=this.r[i];return s}
}
