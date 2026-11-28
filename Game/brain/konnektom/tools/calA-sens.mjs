import {loadGraph} from '../node-load.mjs';import {Brain} from '../core.mjs';import {buildRetina,renderDisks} from '../retina.mjs';import {AZ} from '../calibrateA.mjs';
const g=loadGraph(),ret=buildRetina(g.meta),buf=new Float32Array(ret.n);
for(const cg of [[5,8],[6,8],[8,8],[8,16],[12,16]]){const b=new Brain(g,{classGain:cg});const row=[];
 for(const az of AZ){b.reset();renderDisks(ret,[{az,el:0,r:5,dark:1}],buf);let np=0;for(let j=0;j<ret.n;j++)if(buf[j]>0){b.setExt(ret.idx[j],buf[j]*1.5);np++}b.run(20);row.push(b.sum(g.meta.groups.descending).toFixed(2)+'('+np+')')}
 console.log(cg.join('/'),row.join(' '))}
