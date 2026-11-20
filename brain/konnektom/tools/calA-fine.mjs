import {loadGraph} from '../node-load.mjs';import {checkParams} from '../calibrateA.mjs';
const g=loadGraph();for(const a of [4.5,5,5.5])for(const c of [4,6,8,10,12,16]){const r=checkParams(g,[a,c]);console.log(a+'/'+c,r.ok?'ГОДЕН':r.why,JSON.stringify(r.info?.dn||''),r.info?.eyeL?JSON.stringify(r.info.eyeR):'')}
