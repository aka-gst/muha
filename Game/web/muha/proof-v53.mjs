// Оценка хода и среднее для проверки «до → после» — побуквенно из Школы Мухи v53
// (Game/releases/v53/Game/brain/ui.js). tools/check-muha.mjs сверяет строки между метками.
// как в v53 ui.js ↓
function outcomeValue(e){if(Number.isFinite(Number(e?.performance)))return Number(e.performance);if(typeof e?.success==='boolean')return e.success?1:0;return Math.max(0,Math.min(1,.5+(Number(e?.reward)||0)/4));}
function avg(a=[]){return a.length?a.reduce((s,x)=>s+x,0)/a.length:null}
// как в v53 ui.js ↑
export {outcomeValue,avg};
