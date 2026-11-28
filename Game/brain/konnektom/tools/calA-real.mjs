import {loadGraph} from '../node-load.mjs';import {calibrateGraph} from '../calibrateA.mjs';
const t0=Date.now();const r=calibrateGraph(loadGraph(),(...a)=>console.log(`[${((Date.now()-t0)/1000).toFixed(0)}с]`,...a));console.log(JSON.stringify({classGain:r.classGain,info:r.info}));
