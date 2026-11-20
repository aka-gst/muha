import assert from 'node:assert/strict';
import {learningTrend} from '../core/learning-curve.js';
const low=Array.from({length:18},(_,i)=>({reward:-.2,ok:false,performance:.15+i*.002}));
const high=Array.from({length:18},(_,i)=>({reward:.35,ok:true,performance:.72+i*.003}));
const trend=learningTrend([...low,...high]);
assert.equal(trend.ready,true);assert.equal(trend.state,'up');assert.ok(trend.deltaPoints>20);assert.ok(trend.rewardDelta>.4);assert.ok(trend.windows.length>=4);
const flat=learningTrend(Array.from({length:30},()=>({reward:0,ok:false,performance:.5})));assert.equal(flat.ready,true);assert.equal(flat.state,'flat');
const short=learningTrend([{reward:1}]);assert.equal(short.ready,false);assert.equal(short.state,'insufficient');
console.log('V49 LEARNING CURVE SMOKE OK · live trend is descriptive, frozen ZERO↔LEARNED remains proof');
