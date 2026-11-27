// Личный рекорд и серия побед (разбор Fable 27.11, п.4): только в этом браузере (localStorage), по игре и мухе.
// Рекорд — лучшая разница «ты − муха»; серия — побед подряд (поражение, ничья или «сдаться» её обнуляют).
const KEY='muha-lichnoe';
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch{return {}}};
// Лестница (п.3): обученная муха открыта, если в этой игре хоть раз обыграл новорождённую.
export const otkryta=game=>(read()[`${game}:novorozhdennaya`]?.wins||0)>0;
export function lichnoe(game,sila){const v=read()[`${game}:${sila}`];return v&&typeof v.best==='number'?v:null}
// Записать партию; вернуть {rekord:true}, если разница лучше прежней (первая партия — тоже рекорд, но без праздника).
export function zapisat(game,sila,y,f){const all=read(),k=`${game}:${sila}`,v=all[k]||{best:null,games:0,streak:0,bestStreak:0};
  const d=y-f,rekord=v.best!==null&&d>v.best;v.wins=(v.wins||0)+(y>f?1:0);if(v.best===null||d>v.best)v.best=d;v.games++;v.streak=y>f?v.streak+1:0;v.bestStreak=Math.max(v.bestStreak,v.streak);
  all[k]=v;try{localStorage.setItem(KEY,JSON.stringify(all))}catch{}return {rekord,...v}}
