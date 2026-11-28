import assert from 'node:assert/strict';
import {legalMoves,findLines,validateBoard,situation} from './lines-rules.mjs';
const empty=()=>Array.from({length:9},()=>Array(9).fill(null));
const a=empty();a[4][0]=0;a[4][1]=0;a[4][2]=0;a[4][3]=0;a[8][8]=0;
assert.equal(validateBoard(a),true);const legal=legalMoves(a);assert.ok(legal.length>0);
for(const move of legal){assert.notEqual(a[move.from[1]][move.from[0]],null);assert.equal(a[move.to[1]][move.to[0]],null)}
const known=legal.find(m=>m.from[0]===8&&m.from[1]===8&&m.to[0]===4&&m.to[1]===4);assert.ok(known,'a legal move to complete the line must exist');const b=a.map(r=>r.slice());b[known.from[1]][known.from[0]]=null;b[known.to[1]][known.to[0]]=0;assert.equal(findLines(b).size,5);assert.ok(situation(a,0).context.includes('stage:1'));
const src=await (await import('node:fs/promises')).readFile(new URL('./lines-rules.mjs',import.meta.url),'utf8');assert.doesNotMatch(src,/recommend\s*\(|rankMoves|utility/);
console.log(`PASS environment rules only: ${legal.length} legal moves; no recommendation policy`);
