// Project Brain ↔ Local Agent Gateway. The browser only talks to its own Brain server.
const $=selector=>document.querySelector(selector);
const state={last:null,busy:false};
async function api(url, init={}){
 const response=await fetch(url,{cache:'no-store',...init});
 let data;try{data=await response.json()}catch{throw new Error(`HTTP ${response.status}: некорректный JSON`)}
 if(!response.ok)throw new Error(data.error||`HTTP ${response.status}`);
 return data;
}
function badge(selector,text,online){const el=$(selector);if(!el)return;el.textContent=text;el.className='bridgeChip '+(online?'online':'offline')}
function output(message){const el=$('#bridgeResponse');if(el)el.textContent=message}
function settings(){const model=$('#bridgeModel')?.value||'';return {model:model==='__none__'?'':model,backend:$('#bridgeBackend')?.value||'ollama'}}
async function refresh(){try{
 const data=await api('/api/bridge/health');state.last=data;
 badge('#bridgeGatewayState',data.gateway?.online?'GATEWAY · ONLINE':'GATEWAY · OFFLINE',data.gateway?.online);
 badge('#bridgeOllamaState',data.ollama?.online?'OLLAMA · ONLINE':'OLLAMA · OFFLINE',data.ollama?.online);
 badge('#bridgeModelCount',`МОДЕЛИ · ${data.allowedModels?.length||0}`,(data.allowedModels?.length||0)>0);
 const rec=data.broker?.recommendation;badge('#bridgeBrokerState',rec?`BROKER · ${rec.backend.toUpperCase()} / ${rec.model}`:'BROKER · НЕТ ПРОФИЛЯ',!!rec);
 const sel=$('#bridgeModel'),previous=sel.value;sel.innerHTML='';
 const available=data.allowedModels||[];
 sel.append(new Option('AUTO · MODEL BROKER',''));
 if(!available.length)sel.append(new Option('Нет разрешённых моделей','__none__'));
 for(const model of available){const opt=new Option(model,model);sel.append(opt)}
 if(previous===''||available.includes(previous))sel.value=previous;else sel.value='';
 const working=!!data.gateway?.online && !!data.configured && available.length>0;
 if($('#bridgeAsk'))$('#bridgeAsk').disabled=!working;
 if($('#bridgeReview'))$('#bridgeReview').disabled=!working;
 $('#bridgeHint').textContent=!data.gateway?.online
   ?'Gateway не запущен. Программа может продолжать работу с Jev и Lava; смотри журнал запуска для настройки локальной модели.'
   :!data.ollama?.online?'Шлюз работает, но Ollama не отвечает. Можно выбрать MLX, если его сервер отдельно запущен.'
   :`Gateway активен, моделей на Ollama: ${data.ollama?.models?.length||0}. Разрешённые модели: ${available.join(', ')||'нет'}. ${rec?`Broker рекомендует ${rec.backend}/${rec.model}: ${rec.reason}. `:''}Quality берётся только из точных committed benchmark-пар; runtime success означает только успешный ответ. Запросы не уходят в Vercel.`;
 const demo=$('#bridgeDemo');if(demo)demo.href=data.link||'http://127.0.0.1:8642/demo';
}catch(e){badge('#bridgeGatewayState','GATEWAY · ОШИБКА',false);$('#bridgeHint').textContent='Ошибка проверки шлюза: '+e.message;$('#bridgeAsk').disabled=true;$('#bridgeReview').disabled=true}}
async function request(kind){if(state.busy)return;state.busy=true;
 const b=$(kind==='ask'?'#bridgeAsk':'#bridgeReview');const old=b.textContent;b.disabled=true;b.textContent='ЛОКАЛЬНАЯ МОДЕЛЬ ДУМАЕТ…';
 output('Запрос отправлен только через локальный Gateway. Внешние действия не запускаются.');
 try {
  let response;
  if(kind==='ask'){
   const text=$('#bridgePrompt').value.trim();if(!text)throw new Error('Напиши вопрос или задачу');
   response=await api('/api/bridge/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text,...settings()})});
   output(`${response.answer}\n\n— ${response.model} / ${response.backend} · ${(response.latencyMs/1000).toFixed(1)} с · ${response.brokerSelection?.reason||'explicit selection'} · ответ модели, не проверенный факт`);
  }else{
   const tasks=await api('/api/brain/tasks');const task=(tasks.tasks||[]).find(x=>x.status==='open');
   if(!task)throw new Error('Нет открытой задачи. Сначала добавь её через Inbox.');
   response=await api('/api/bridge/review',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({taskId:task.id,...settings()})});
   output(`Задача: ${task.text}\n\nМнение локальной модели (${response.review.model}):\n${response.review.answer}\n\n— Это предложение, а не выполненное действие. Рецензия сохранена в журнале.`);
  }
 } catch (e){output('Ошибка: '+e.message)}
 finally {state.busy=false;b.textContent=old;await refresh()}
}
$('#bridgeRefresh')?.addEventListener('click',refresh);
$('#bridgeAsk')?.addEventListener('click',()=>request('ask'));
$('#bridgeReview')?.addEventListener('click',()=>request('review'));
refresh();setInterval(refresh,15000);
