import {loadGraph} from '../node-load.mjs';const g=loadGraph(),M=g.meta,T=i=>M.types[M.typeIdx[i]],S=i=>M.sides[M.sideIdx[i]];
const isKC=new Uint8Array(g.n);M.groups.kc.forEach(i=>isKC[i]=1);const isMB=new Uint8Array(g.n);M.groups.mbon.forEach(i=>isMB[i]=1);
const pre={};for(let i=0;i<g.n;i++){if(isKC[i])continue;let s=0;for(let e=g.off[i];e<g.off[i+1];e++)if(isKC[g.tg[e]])s+=g.w[e];if(s>0){const t=T(i);pre[t]=pre[t]||{n:0,s:0};pre[t].n++;pre[t].s+=s}}
const pn=Object.entries(pre).filter(([t])=>/PN/.test(t));console.log('типов PN→KC',pn.length,'клеток',pn.reduce((a,x)=>a+x[1].n,0),'синапсов',pn.reduce((a,x)=>a+x[1].s,0));
console.log('прочие входы KC (топ)',Object.entries(pre).filter(([t])=>!/PN/.test(t)).sort((a,b)=>b[1].s-a[1].s).slice(0,12).map(([t,v])=>t+':'+v.n+'/'+v.s).join(' '));
let kcmb=0,nk=0;for(const i of M.groups.kc)for(let e=g.off[i];e<g.off[i+1];e++)if(isMB[g.tg[e]]){kcmb++;}console.log('KC→MBON связей (≥5)',kcmb);
let dm={};for(const d of [...M.groups.pam,...M.groups.ppl1])for(let e=g.off[d];e<g.off[d+1];e++)if(isMB[g.tg[e]]){const k=g.tg[e];dm[k]=dm[k]||{pam:0,ppl:0};dm[k][/^PAM/.test(T(d))?'pam':'ppl']+=g.w[e]}
const mb=M.groups.mbon;let a=0,v=0,none=0;for(const k of mb){const x=dm[k];if(!x)none++;else if(x.ppl>x.pam)a++;else v++}console.log('MBON',mb.length,'PPL1-отсек(приближение)',a,'PAM-отсек(избегание)',v,'без DAN',none);
