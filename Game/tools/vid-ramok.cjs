// Проверка вида рамок поединка (Рот 23.11): в каждой рамке (твоя, мухи)
//  1) доска целиком внутри ячейки; 2) логотип не пересекает плашку счёта; 3) пустая полоса сверху/снизу ≤5% высоты ячейки;
//  4) чужих рекордов не видно; 5) кнопок игры не видно (кроме стрелок Тетколора в твоём поле).
// Экспорт: proverit(page, game) → [{ramka, ok, ...числа, beda:[...]}]. Вызывать во время партии.
exports.proverit=(pg,game)=>pg.evaluate(game=>{
 const SEL=game==='lines'?{board:'#board',logo:'.brand',score:'.sidebar-top .meter',content:['#board','.sidebar-top .meter','.sidebar-top .preview'],records:['.records','#records'],keep:/cell/}
  :{board:'.well',logo:'.topline > span',score:'.panel.stats',content:['.well','.panel.stats','.panel.controls .preview','.touch'],records:['.global-scores'],keep:/./};
 const res=['fYou','fFly'].map(id=>{const f=document.getElementById(id),slot=f.closest('.slot').getBoundingClientRect(),fr=f.getBoundingClientRect(),k=fr.width/f.offsetWidth,d=f.contentDocument,w=d.defaultView;
  const vis=e=>{if(!e)return false;const s=w.getComputedStyle(e),b=e.getBoundingClientRect();return s.visibility!=='hidden'&&s.display!=='none'&&+s.opacity>0&&b.width>0&&b.height>0};
  const pr=e=>{const b=e.getBoundingClientRect();return {l:fr.left+b.left*k,t:fr.top+b.top*k,r:fr.left+b.right*k,b:fr.top+b.bottom*k}};
  const clip=r=>({l:Math.max(r.l,slot.left),t:Math.max(r.t,slot.top),r:Math.min(r.r,slot.right),b:Math.min(r.b,slot.bottom)});
  const inSlot=r=>{const c=clip(r);return c.r>c.l+1&&c.b>c.t+1};
  const beda=[],out={ramka:id};
  const bd=d.querySelector(SEL.board);if(!bd)beda.push('нет доски');else{const r=pr(bd);out.доска=`${Math.round(r.r-r.l)}×${Math.round(r.b-r.t)}`;
   const vne=Math.max(slot.top-r.t,r.b-slot.bottom,slot.left-r.l,r.r-slot.right);if(vne>1)beda.push(`доска за рамкой на ${Math.round(vne)} px`)}
  const logos=[...d.querySelectorAll(SEL.logo)].filter(vis).map(pr).filter(inSlot),scs=[...d.querySelectorAll(SEL.score)].filter(vis).map(pr).filter(inSlot);
  for(const a of logos)for(const b of scs)if(a.l<b.r-1&&b.l<a.r-1&&a.t<b.b-1&&b.t<a.b-1)beda.push('логотип налезает на счёт');
  if(bd&&vis(bd)){const cells=game==='lines'?[...bd.querySelectorAll('.cell')]:[bd];const cr=cells.map(e=>e.getBoundingClientRect());
   const B0={l:Math.min(...cr.map(q=>q.left)),t:Math.min(...cr.map(q=>q.top)),r:Math.max(...cr.map(q=>q.right)),b:Math.max(...cr.map(q=>q.bottom))};
   const B={l:fr.left+B0.l*k,t:fr.top+B0.t*k,r:fr.left+B0.r*k,b:fr.top+B0.b*k};for(const sel of SEL.content.slice(1))for(const e of d.querySelectorAll(sel)){if(!vis(e)||e.contains(bd)||bd.contains(e))continue;const a0=e.getBoundingClientRect(),il=Math.max(a0.left,B0.l),ir=Math.min(a0.right,B0.r),it=Math.max(a0.top,B0.t),ib=Math.min(a0.bottom,B0.b);
     if(ir-il<2||ib-it<2)continue;
     // пересечение есть; закрывает ли? — что сверху в точках пересечения: клетка доски или плашка
     let zakryto=0;for(const fx of [.25,.5,.75])for(const fy of [.25,.5,.75]){const h=d.elementFromPoint(il+(ir-il)*fx,it+(ib-it)*fy);if(h&&!bd.contains(h)&&(e.contains(h)||h===e))zakryto++}
     if(zakryto)beda.push('плашка '+sel+' закрывает клетки доски')}}
  const cs=SEL.content.flatMap(s=>[...d.querySelectorAll(s)]).filter(vis).map(pr).filter(inSlot).map(clip);
  if(cs.length){const top=Math.min(...cs.map(r=>r.t)),bot=Math.max(...cs.map(r=>r.b)),lef=Math.min(...cs.map(r=>r.l)),rig=Math.max(...cs.map(r=>r.r)),H=slot.height;
   out.полоса_сверху=Math.round(top-slot.top);out.полоса_снизу=Math.round(slot.bottom-bot);out.поля_слева_справа=`${Math.round(lef-slot.left)}/${Math.round(slot.right-rig)}`;
   // поле заполнено, если упирается в ячейку хотя бы по одной оси (по высоте или по ширине) — пустота по другой оси неизбежна
   const p=Math.min(Math.max(top-slot.top,slot.bottom-bot)/H,Math.max(lef-slot.left,slot.right-rig)/slot.width);out.пустая_доля=Math.round(p*100)+'%';out._p=p;out._k=f.dataset.scale}
  const rec=SEL.records.flatMap(s=>[...d.querySelectorAll(s)]).filter(vis).map(pr).filter(inSlot);if(rec.length)beda.push('видны рекорды игры');
  const btn=[...d.querySelectorAll('button,a')].filter(e=>vis(e)&&inSlot(pr(e))&&!/cell/.test(e.className)&&!(id==='fYou'&&e.closest('.touch'))).map(e=>(e.textContent||'').trim().slice(0,12));
  if(btn.length)beda.push('кнопки игры: '+btn.join(', '));
  // 6) управление: на сенсорном экране в Тетколоре у тебя видны его стрелки в ячейке или наши (#pad)
  if(id==='fYou'&&game==='tetcolor'&&matchMedia('(pointer:coarse)').matches){const pad=document.getElementById('pad');const nashi=pad&&!pad.hidden&&pad.getBoundingClientRect().height>0;
   const ego=[...d.querySelectorAll('.touch button')].filter(e=>vis(e)&&inSlot(pr(e))).length;out.strelki=nashi?'наши':ego;if(!nashi&&ego<5)beda.push(`стрелок видно ${ego} из 5`)}
  out.beda=beda;return out});
 // Пустота: оба поля одного масштаба (Сергей 27.11 «два одинаковых поля»), поэтому полосу у одного поля оправдывает то,
 // что другое заполнено (его пустота ≤5%) при том же масштабе. Пусто у обоих — дефект.
 for(const o of res){const drug=res.find(x=>x!==o);if(o._p>0.05&&!(drug._p<=0.05&&drug._k===o._k))o.beda.push(`пустая полоса ${Math.round(o._p*100)}% высоты`);
   o.ok=!o.beda.length}
 for(const o of res){delete o._p;delete o._k}
 return res},game);
