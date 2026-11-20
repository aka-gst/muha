// v53 · ШКОЛА МУХИ — which game the Fly studies next.
// Never-studied games first, then games where it is not yet better than a
// random Fly, then the ones it has learned (fewest lessons first). A game
// that failed to answer twice and never produced a proof is skipped.
export const PROVED_DELTA=3;
export function pickSchoolGame(modesList=[],diary={},lastId=''){
 const rows=modesList.map((m,i)=>{
  const g=diary.games?.[m.id],last=g?.proofs?.at?.(-1),proved=!!last&&last.delta>PROVED_DELTA,broken=(g?.fails||0)>=2&&!(g?.proofs?.length);
  let rank=!g||!g.lessons?0:proved?3+(g.lessons||0)*.25:1+(g.lessons||0)*.25;
  if(broken)rank=9;else if(m.id===lastId)rank+=.5;
  return {m,i,rank};
 });
 rows.sort((a,b)=>a.rank-b.rank||a.i-b.i);
 return rows.length&&rows[0].rank<9?rows[0].m:null;
}
