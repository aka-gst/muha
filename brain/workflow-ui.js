// QA Observatory / Evidence Ledger / Codex handoff.
// This UI was missing from the v32 bundle; the backend existed but the buttons
// could not be wired. All actions are user-initiated and call the fixed suite API.
const $=s=>document.querySelector(s);
const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let latest=null,tasks=[],refreshing=false,activeRun=false;
async function request(url,options={}){
 const r=await fetch(url,{cache:'no-store',...options});const raw=await r.text();
 let value;try{value=JSON.parse(raw)}catch{value={error:raw.slice(0,200)}}
 if(!r.ok)throw Error(value.error||`HTTP ${r.status}`);return value;
}
function show(s){if($('#workflowOutput'))$('#workflowOutput').textContent=String(s)}
function preserveOptions(sel,items,placeholder){
 if(!sel)return;const old=sel.value;sel.replaceChildren();
 for(const [value,title]of items)sel.add(new Option(title,value));
 if(items.some(([value])=>value===old))sel.value=old;
 else if(!items.length)sel.add(new Option(placeholder,''));
}
function matchedEvidence(){const id=$('#workflowTask')?.value,task=tasks.find(t=>t.id===id);return (latest?.latest||[]).filter(e=>e.kind==='qa-run'&&e.status==='passed'&&e.project===task?.project)}
function syncEvidence(){const matches=matchedEvidence();preserveOptions($('#workflowProof'),matches.map(e=>[e.id,`${e.label} · ${e.sha256?.slice(0,10)}…`]),'Нет подходящей пройденной проверки');}
async function refresh(){if(refreshing)return;refreshing=true;
 try{
  const [qa,db,obs]=await Promise.all([request('/api/workflow/status'),request('/api/brain/tasks'),request('/api/qa/observatory')]);
  latest=qa;tasks=db.tasks||[];
  const qstate=$('#workflowQaState'),bstate=$('#workflowBlockers');if(qstate){qstate.textContent=`OBSERVATORY · ${String(obs.status||'unknown').toUpperCase()}`;qstate.className='bridgeChip '+(obs.status==='ready'?'online':'offline')}if(bstate){const critical=(obs.blockers||[]).filter(x=>x.severity==='critical').length,warn=(obs.blockers||[]).filter(x=>x.severity==='warning').length;bstate.textContent=`BLOCKERS · ${critical}C / ${warn}W`;bstate.className='bridgeChip '+(!critical&&!warn?'online':'offline')}
  const integrity=$('#workflowIntegrity');if(integrity){integrity.textContent=qa.ok?'LEDGER · SHA256 ПРОВЕРЕН':'LEDGER · ОШИБКА ЦЕПОЧКИ';integrity.className='bridgeChip '+(qa.ok?'online':'offline')}
  $('#workflowRunState').textContent=qa.running?`QA · ${qa.running.suite}`:'QA · ГОТОВ';
  $('#workflowTotal').textContent=`ПРОВЕРКИ · ${qa.count||0}`;
  preserveOptions($('#workflowSuite'),(qa.available||[]).map(e=>[e.id,e.label]),'Нет доступных тестов');
  preserveOptions($('#workflowTask'),tasks.filter(t=>t.status!=='done').map(t=>[t.id,`${t.project} · ${t.text.slice(0,70)}`]),'Открытых задач нет');
  syncEvidence();
  $('#workflowRun').disabled=!!qa.running||activeRun||!qa.ok;
  $('#workflowAttach').disabled=!matchedEvidence().length||!$('#workflowTask').value||!qa.ok;
  $('#workflowHandoff').disabled=!$('#workflowTask').value||!qa.ok;
  $('#workflowCopy').disabled=!$('#workflowTask').value||!qa.ok;
  const selectedTask=tasks.find(t=>t.id===$('#workflowTask').value);
  $('#workflowVerifyGitHub').disabled=!selectedTask||selectedTask.executor!=='coding_agent';
  $('#workflowHistory').innerHTML=(qa.latest||[]).map(e=>`<div class="workflowEvidenceRow ${e.status==='passed'?'pass':e.status==='failed'?'fail':''}"><div><strong>${escapeHtml(e.status.toUpperCase())} · ${escapeHtml(e.label||e.kind)}</strong><small>${escapeHtml(e.at)} · SHA256 ${escapeHtml(e.sha256?.slice(0,18)||'—')}…${e.taskId?' · задача '+escapeHtml(e.taskId):''}</small></div><button data-evidence-id="${escapeHtml(e.id)}">ПОДРОБНОСТИ</button></div>`).join('')||'<small>Журнал проверок пока пуст.</small>';
  for(const button of document.querySelectorAll('[data-evidence-id]'))button.onclick=async()=>{
   try{const x=await request(`/api/workflow/evidence?id=${encodeURIComponent(button.dataset.evidenceId)}`);show(JSON.stringify(x,null,2))}catch(e){show('Ошибка загрузки доказательства: '+e.message)}
  };
 }catch(e){show('Ошибка QA Observatory: '+String(e.message||e))}
 finally{refreshing=false}
}
$('#workflowSnapshot')?.addEventListener('click',async()=>{try{const x=await request('/api/qa/snapshot',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});const b=x.snapshot?.blockers||[];const lines=[`QA SNAPSHOT ${x.snapshot?.status||'unknown'}`,String(x.snapshot?.at||''),`Blockers: ${b.length}`,...b.map(v=>`- ${String(v.severity||'').toUpperCase()} · ${v.plane} · ${v.message}`)];show(lines.join('\n'));await refresh()}catch(e){show('Не удалось сохранить QA snapshot: '+e.message)}});
$('#workflowRefresh')?.addEventListener('click',refresh);
$('#workflowTask')?.addEventListener('change',()=>{syncEvidence();const task=tasks.find(t=>t.id===$('#workflowTask').value);if($('#workflowVerifyGitHub'))$('#workflowVerifyGitHub').disabled=!task||task.executor!=='coding_agent'});
$('#workflowRun')?.addEventListener('click',async()=>{
 if(activeRun)return;activeRun=true;$('#workflowRun').disabled=true;
 const suite=$('#workflowSuite')?.value;show(`Запущена фиксированная проверка ${suite}. Она может занять некоторое время. Команды из заданий не исполняются.`);
 try{const x=await request('/api/workflow/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({suite})});
  show(`СТАТУС: ${x.evidence.status.toUpperCase()}\nСьют: ${x.evidence.suite}\nSHA256: ${x.evidence.hash}\n\n${x.evidence.execution?.output||'Нет вывода'}\n\n${x.evidence.summary}`)
 }catch(e){show('Проверка не завершилась: '+e.message)}finally{activeRun=false;await refresh()}
});
$('#workflowAttach')?.addEventListener('click',async()=>{
 const taskId=$('#workflowTask')?.value,evidenceId=$('#workflowProof')?.value;
 if(!taskId||!evidenceId)return show('Выбери задачу и подходящий QA-результат.');
 try{const x=await request('/api/workflow/attach',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({taskId,evidenceId})});show(`QA проверка прикреплена к задаче. Статус задачи НЕ изменился.\n${x.evidence.label}\nSHA256: ${x.evidence.sha256}`);await refresh()}
 catch(e){show('Нельзя прикрепить QA: '+e.message)}
});
async function handoffText(){const id=$('#workflowTask')?.value;if(!id)throw Error('Выбери задачу');const r=await fetch('/api/workflow/handoff?taskId='+encodeURIComponent(id),{cache:'no-store'});const txt=await r.text();if(!r.ok)throw Error(txt.slice(0,250));return txt}
$('#workflowHandoff')?.addEventListener('click',async()=>{
 try{const txt=await handoffText(),blob=new Blob([txt],{type:'text/markdown'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='codex-handoff.md';a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);show('Задание Codex скачано. В GitHub ничего автоматически не изменилось.')}
 catch(e){show('Не удалось скачать задание: '+e.message)}
});
$('#workflowCopy')?.addEventListener('click',async()=>{
 try{const txt=await handoffText();await navigator.clipboard.writeText(txt);show('Задание для Codex скопировано. Запуск и подтверждение выполняются отдельно.')}catch(e){show('Копирование не удалось: '+e.message)}
});
$('#workflowVerifyGitHub')?.addEventListener('click',async()=>{
 const taskId=$('#workflowTask')?.value,repo=$('#workflowRepo')?.value?.trim(),commitSha=$('#workflowCommit')?.value?.trim(),prUrl=$('#workflowPr')?.value?.trim();
 const task=tasks.find(t=>t.id===taskId);
 if(!taskId||task?.executor!=='coding_agent')return show('Выбери coding-задачу Brain. GitHub verifier не закрывает задачи других исполнителей.');
 if(!repo||!commitSha)return show('Для проверки нужны owner/repo и commit SHA. PR URL можно оставить пустым.');
 $('#workflowVerifyGitHub').disabled=true;show(`Проверяю GitHub evidence read-only: ${repo} @ ${commitSha}. Ничего в GitHub не изменяется.`);
 try{
  const x=await request('/api/coding/github-verify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({taskId,repo,commitSha,prUrl})});
  const e=x.row?.evidence||{},checks=e.checks||{};
  show([
   `GITHUB EVIDENCE: ${e.verification||'unverified'}`,
   `Repo: ${e.repo||repo}`,
   `Commit: ${e.commit?.sha||commitSha}`,
   `PR: ${e.pr?.url||prUrl||'не указан'}`,
   `Artifact verified: ${e.artifactVerified?'ДА':'НЕТ'}`,
   `QA/check-runs verified: ${e.qaVerified?'ДА':'НЕТ'}`,
   `Checks: ${checks.passing??0}/${checks.total??0}`,
   `Brain task closed: ${x.taskClosed?'ДА':'НЕТ'}`,
   '',
   x.taskClosed?'Задача закрыта только потому, что GitHub evidence + checks подтверждены.':'Задача остаётся открытой: одного существования commit/PR недостаточно.'
  ].join('\n'));
  await refresh();
 }catch(e){show('GitHub evidence не подтверждено: '+e.message)}
 finally{const t=tasks.find(t=>t.id===$('#workflowTask')?.value);if($('#workflowVerifyGitHub'))$('#workflowVerifyGitHub').disabled=!t||t.executor!=='coding_agent'}
});
refresh();setInterval(refresh,7500);
