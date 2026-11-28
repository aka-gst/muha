const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const now=()=>new Date().toISOString();
const short=(s,n=92)=>String(s??'').replace(/\s+/g,' ').trim().slice(0,n);
const pct=v=>Math.round(clamp(Number(v)||0,0,1)*100);

function actionName(action,index){
  return short(action?.label||action?.id||`действие ${Number(index)+1}`,54);
}
function contextName(obs={}){
  return short(obs.summary||obs.context||'текущая ситуация',82);
}
function bucket(v,steps){
  for(const step of steps)if(v>=step)return step;
  return 0;
}

/**
 * Explainable, evidence-only insight layer.
 *
 * It does NOT choose actions and it does NOT modify rewards or weights.
 * Every message is derived from real choice/outcome/learner telemetry.
 */
export class InsightEngine{
  constructor({emit,maxHistory=40}={}){
    this.emit=emit||(()=>{});
    this.maxHistory=maxHistory;
    this.history=[];
    this.seen=new Set();
    this.byContextAction=new Map();
    this.lastMetricBuckets=new Map();
  }

  reset(mode=null){
    if(!mode){
      this.history=[];
      this.seen.clear();
      this.byContextAction.clear();
      this.lastMetricBuckets.clear();
      return;
    }
    this.history=this.history.filter(x=>x.mode!==mode);
    for(const key of [...this.seen])if(key.startsWith(mode+'|'))this.seen.delete(key);
    for(const key of [...this.byContextAction.keys()])if(key.startsWith(mode+'|'))this.byContextAction.delete(key);
    for(const key of [...this.lastMetricBuckets.keys()])if(key.startsWith(mode+'|'))this.lastMetricBuckets.delete(key);
  }

  _push(insight,{dedupeKey='',once=false}={}){
    const item={
      id:`insight-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,
      at:now(),
      ...insight
    };
    const key=dedupeKey?`${item.mode}|${dedupeKey}`:'';
    if(once&&key&&this.seen.has(key))return null;
    if(once&&key)this.seen.add(key);
    this.history.push(item);
    if(this.history.length>this.maxHistory)this.history.splice(0,this.history.length-this.maxHistory);
    this.emit(item);
    return item;
  }

  onChoice({mode,obs,choice,selected,metrics={}}={}){
    if(!mode||!choice)return null;
    const name=actionName(selected,choice.action);
    const context=contextName(obs);

    // This is not called an "insight": exploration is a transparent current thought.
    if(choice.explored){
      return this._push({
        mode,kind:'exploration',level:'live',
        title:'ПРОВЕРЯЮ НОВЫЙ ВАРИАНТ',
        text:`Сейчас я пробую «${name}» не потому, что уже уверена, а чтобы собрать опыт.`,
        evidence:`ε=${Number(choice.epsilon||0).toFixed(2)} · ситуация: ${context}`,
        confidence:Math.round((1-Number(choice.epsilon||0))*100)
      });
    }

    if(Number(choice.margin)>=0.08){
      return this._push({
        mode,kind:'preference',level:'live',
        title:'СЕЙЧАС Я ПРЕДПОЧИТАЮ ЭТО ДЕЙСТВИЕ',
        text:`В ситуации «${context}» действие «${name}» сейчас имеет лучшую Q-оценку.`,
        evidence:`Q=${Number(choice.q||0).toFixed(3)} · отрыв от следующего варианта ${Number(choice.margin||0).toFixed(3)}`,
        confidence:Math.round(clamp(Number(choice.margin||0)*220,0,95))
      });
    }
    return null;
  }

  onOutcome({mode,obs,choice,selected,result={},learned=null,metrics={},modeState={},policyMode='train'}={}){
    if(!mode||!choice)return [];
    const emitted=[];
    const name=actionName(selected,choice.action);
    const context=contextName(obs);
    const reward=Number(result.reward)||0;
    const success=typeof result.success==='boolean'?result.success:reward>0;
    const key=`${mode}|${short(obs?.context||obs?.summary||'global',60)}|${selected?.id||choice.action}`;
    const stat=this.byContextAction.get(key)||{n:0,successes:0,reward:0};
    stat.n++;
    if(success)stat.successes++;
    stat.reward+=reward;
    this.byContextAction.set(key,stat);

    // Direct update evidence: the value of the exact chosen action moved.
    if(policyMode==='train'&&learned){
      const delta=Number(learned.qAfter)-Number(learned.qBefore);
      if(reward>0.05&&delta>0.025){
        const x=this._push({
          mode,kind:'update-positive',level:'learning',
          title:'ЭТОТ ОПЫТ ПОВЫСИЛ ЦЕННОСТЬ ДЕЙСТВИЯ',
          text:`После результата «${short(result.summary||'успех',70)}» я повысила оценку действия «${name}».`,
          evidence:`reward ${reward>=0?'+':''}${reward.toFixed(3)} · Q ${Number(learned.qBefore).toFixed(3)} → ${Number(learned.qAfter).toFixed(3)}`,
          confidence:Math.round(clamp(Math.abs(delta)*450,18,94))
        });
        if(x)emitted.push(x);
      }else if(reward<-.05&&delta<-.025){
        const x=this._push({
          mode,kind:'update-negative',level:'learning',
          title:'Я УЧУСЬ ИЗБЕГАТЬ ЭТОГО',
          text:`После результата «${short(result.summary||'неудача',70)}» оценка действия «${name}» снизилась.`,
          evidence:`reward ${reward.toFixed(3)} · Q ${Number(learned.qBefore).toFixed(3)} → ${Number(learned.qAfter).toFixed(3)}`,
          confidence:Math.round(clamp(Math.abs(delta)*450,18,94))
        });
        if(x)emitted.push(x);
      }
    }

    // Repeated evidence in the same real context, not one lucky outcome.
    if(stat.n>=4){
      const rate=stat.successes/stat.n,avg=stat.reward/stat.n;
      const evidenceKey=`pattern:${key}:${stat.n<8?4:stat.n<16?8:16}`;
      if(rate>=.75&&avg>.04){
        const x=this._push({
          mode,kind:'pattern-positive',level:'insight',
          title:'ИНСАЙТ: Я НАШЛА ПОВТОРЯЮЩИЙСЯ УДАЧНЫЙ ПАТТЕРН',
          text:`В похожей ситуации «${context}» действие «${name}» часто срабатывает.`,
          evidence:`${stat.successes}/${stat.n} успешных исходов · средний reward ${avg>=0?'+':''}${avg.toFixed(3)}`,
          confidence:Math.round(clamp(rate*(1-Math.exp(-stat.n/7))*100,30,96))
        },{dedupeKey:evidenceKey,once:true});
        if(x)emitted.push(x);
      }else if(rate<=.25&&avg<-.04){
        const x=this._push({
          mode,kind:'pattern-negative',level:'insight',
          title:'ИНСАЙТ: ЭТОТ ПАТТЕРН МНЕ ВРЕДИТ',
          text:`В похожей ситуации «${context}» действие «${name}» регулярно даёт плохой результат.`,
          evidence:`${stat.successes}/${stat.n} успешных исходов · средний reward ${avg.toFixed(3)}`,
          confidence:Math.round(clamp((1-rate)*(1-Math.exp(-stat.n/7))*100,30,96))
        },{dedupeKey:evidenceKey,once:true});
        if(x)emitted.push(x);
      }
    }

    // Human-readable learning milestones from existing truthful metrics.
    const milestones=[
      ['skill',Number(metrics.skill)||0,[80,60,40,20],'НАВЫК'],
      ['confidence',Number(metrics.confidence)||0,[80,60,40,20],'УВЕРЕННОСТЬ'],
      ['revisit',Number(metrics.revisit)||0,[75,50,25],'ЗНАКОМЫЕ СИТУАЦИИ'],
    ];
    for(const [field,value,steps,label] of milestones){
      const b=bucket(value,steps),mk=`${mode}|${field}`;
      const prev=Number(this.lastMetricBuckets.get(mk))||0;
      if(b>prev){
        this.lastMetricBuckets.set(mk,b);
        const titles={
          skill:`ИНСАЙТ: МОЙ ИЗМЕРЕННЫЙ НАВЫК ДОСТИГ ${b}%`,
          confidence:`Я СТАЛА УВЕРЕННЕЕ В ВЫБОРЕ ДЕЙСТВИЙ`,
          revisit:`Я НАЧАЛА УЗНАВАТЬ ПОВТОРЯЮЩИЕСЯ СИТУАЦИИ`
        };
        const texts={
          skill:`Оценка навыка выросла до ${value}%. Это считается из реальных outcomes и performance.`,
          confidence:`Уверенность модели достигла ${value}%; случайное исследование постепенно уменьшается.`,
          revisit:`Повторно встречается около ${value}% контекстов — теперь прошлый опыт чаще применим к текущему состоянию.`
        };
        const x=this._push({
          mode,kind:`milestone-${field}`,level:'insight',
          title:titles[field],
          text:texts[field],
          evidence:`${label}: ${value}% · outcomes ${Number(modeState.outcomes)||0} · updates ${Number(metrics.updates)||0}`,
          confidence:Math.min(95,Math.max(30,value))
        },{dedupeKey:`milestone:${field}:${b}`,once:true});
        if(x)emitted.push(x);
      }
    }

    // Epsilon milestones are especially intuitive for "from zero".
    const eps=Number(modeState.epsilon);
    if(Number.isFinite(eps)){
      const learnedPct=Math.round((1-eps)*100);
      for(const threshold of [25,50,75,90]){
        if(learnedPct>=threshold){
          const x=this._push({
            mode,kind:'exploration-milestone',level:'insight',
            title:threshold>=75?'ИНСАЙТ: Я УЖЕ ЧАЩЕ ИСПОЛЬЗУЮ ОПЫТ, ЧЕМ СЛУЧАЙНОСТЬ':'МОЯ СТРАТЕГИЯ СТАНОВИТСЯ МЕНЕЕ СЛУЧАЙНОЙ',
            text:`Доля перехода от исследования к использованию опыта достигла примерно ${learnedPct}%.`,
            evidence:`epsilon=${eps.toFixed(3)} · исходов ${Number(modeState.outcomes)||0}`,
            confidence:Math.min(95,threshold)
          },{dedupeKey:`epsilon:${threshold}`,once:true});
          if(x)emitted.push(x);
        }
      }
    }

    return emitted;
  }

  snapshot(){
    return this.history.map(x=>({...x}));
  }
}
