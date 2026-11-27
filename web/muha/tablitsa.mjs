// Таблица поединка: облако игр (п.30б). Сервер — судья: выдал зерно, принимает журнал ходов и сам считает оба счёта;
// в таблицу — только победа над мухой (разница > 0), порядок по разнице «ты − муха». ?test — записи с меткой test: (п.30).
// Дуэль дня (разбор Fable 27.11): один расклад на всех до полуночи по Москве, своя таблица (den у записи).
import {t} from './i18n.mjs?v=13';
let S,itog;const $=id=>document.getElementById(id),Q=new URLSearchParams(location.search);
export function svyazat(state,itogFn){S=state;itog=itogFn}
const API=(Q.get('oblako')||'/oblako')+'/api';
export const igraKey=()=>(Q.has('test')?'test:':'')+S.game;
export const segodnya=()=>new Date(Date.now()+3*3600000).toISOString().slice(0,10);
export const topFilter=()=>`igra="${igraKey()}" && den="${S.den?segodnya():''}"`;
export const track=(name,data)=>{try{window.umami&&window.umami.track(name,data)}catch{}};

export async function api(path,body,ms=6000){
  const c=new AbortController(),tm=setTimeout(()=>c.abort(),ms);
  try{
    const r=await fetch(API+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},
      body:body?JSON.stringify(body):undefined,signal:c.signal,cache:'no-store'});
    const j=await r.json().catch(()=>null);if(!r.ok)throw new Error(j&&j.message||('HTTP '+r.status));return j}
  catch(e){throw new Error(e.name==='AbortError'?t('noAnswer'):e.message)}
  finally{clearTimeout(tm)}}

// Окно итога: что сказал судья и таблица выбранной игры (или дня).
export async function showTop(){
  $('top').hidden=false;$('topForm').hidden=true;$('topGame').textContent=t(S.game);$('topList').innerHTML='';
  const note=x=>{$('topNote').textContent=x};
  if(S.sila!=='obuchennaya'){note(t('topNewborn'));return loadTop()}
  if(!S.startId){note(t('topOff')+(S.topErr||t('topNA')));return loadTop()}
  note(t('judging'));try{await S.sudP}catch{}
  const j=S.sud;
  if(!j)note(t('rejected')+(S.sudErr||t('noAnswer')));
  else{itog(j.ty,j.muha);$('sYou').textContent=j.ty;$('sFly').textContent=j.muha;
    if(j.mozhno){note(t('canWin',j.mesto));$('topForm').hidden=false}else note(t('cannot',j.ty,j.muha,j.mesto))}
  await loadTop()}
async function loadTop(mine){
  const li=(txt,cls)=>{const e=document.createElement('li');e.textContent=txt;if(cls)e.className=cls;return e};
  try{
    const f=encodeURIComponent(topFilter()),r=await api(`/collections/poedinki_muhi/records?perPage=10&sort=-raznost,sozdano&filter=${f}`);
    $('topList').replaceChildren(...r.items.map(it=>li(`${it.imya_pokaza||t('noName')} · ${it.ty} : ${it.muha} · ${it.raznost>0?'+':''}${it.raznost}`,it.id===mine?'me':'')));
    if(!r.items.length)$('topList').append(li(t('empty')))}
  catch(e){$('topList').replaceChildren(li(t('topFail')+e.message))}}
export function formaImeni(){
  $('topForm').onsubmit=async e=>{e.preventDefault();$('topSend').disabled=true;
    try{const j=await api('/muha/imya',{start:S.startId,imya:$('topName').value});$('topForm').hidden=true;
      $('topNote').textContent=t('saved',j.mesto,!!j.imya);track('muha-top',{igra:S.game});await loadTop(j.id)}
    catch(err){$('topNote').textContent=t('notSaved')+err.message}
    finally{$('topSend').disabled=false}}}
