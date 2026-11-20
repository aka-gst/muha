import {loadGraph} from '../node-load.mjs';import {checkParams} from '../calibrateA.mjs';import {buildRetina} from '../retina.mjs';
const g=loadGraph(),ret=buildRetina(g.meta);let found=null;
for(const gi of [2,3,4])for(const a of [6,8,10,12,16])for(const c of [8,12,16]){const r=checkParams(g,[a,c],ret,gi);
 console.log('gInh',gi,a+'/'+c,r.ok?'ГОДЕН':r.why,r.info?.dn?JSON.stringify(r.info.dn):'');if(r.ok&&!found)found=[gi,a,c]}
console.log('первый годный',JSON.stringify(found));
