// Язык поединка: все строки страницы — здесь, RU и EN (друг Сергея: «на английском параллельно с русским»).
// Язык — по navigator.language, переключатель RU/EN в шапке, выбор помнится (localStorage, без него — по браузеру).
// Его игры (Линии, Тетколор) английского не имеют и НЕ правятся: страница поединка того же адреса сама подменяет
// видимые русские строки в рамках по словарю RAMKI и следит за перерисовкой (frameEnglish).
const ru1=(n,a,b,c)=>{const m=n%10,h=n%100;return m===1&&h!==11?a:m>=2&&m<=4&&(h<12||h>14)?b:c};
const num=(n,lang)=>Math.round(n).toLocaleString(lang==='en'?'en-US':'ru-RU');
let LANG=(()=>{try{const v=localStorage.getItem('muha-lang');if(v==='ru'||v==='en')return v}catch{}return /^ru|^uk|^be|^kk/i.test(navigator.language||'')?'ru':'en'})();
export const lang=()=>LANG;
export function setLang(v){LANG=v==='en'?'en':'ru';try{localStorage.setItem('muha-lang',LANG)}catch{}document.documentElement.lang=LANG;applyStatic()}
const D={
  title:{ru:'Муха против тебя',en:'You vs a fly'},
  home:{ru:'НА САЙТ',en:'MAIN SITE'},
  langBtn:{ru:'EN',en:'RU'},langAria:{ru:'Switch to English',en:'Переключить на русский'},
  you:{ru:'ты',en:'you'},fly:{ru:'муха',en:'fly'},
  start:{ru:'СТАРТ',en:'START'},wait:{ru:'ЖДУ…',en:'WAIT…'},giveUp:{ru:'СДАТЬСЯ',en:'GIVE UP'},
  coverYou:{ru:'Твоё поле',en:'Your board'},coverHint:{ru:'Выбери игру и муху, жми СТАРТ — минута пойдёт у обоих сразу',en:'Pick a game and a fly, press START — the minute starts for both of you'},
  coverFly:{ru:'Поле мухи',en:'The fly’s board'},
  timeUp:{ru:'Твоя минута вышла',en:'Your minute is up'},doskaZabita:{ru:'Твоя доска забита',en:'Your board is full'},timeUpHint:{ru:'Муха доигрывает свои ходы — счёт сейчас сойдётся',en:'The fly is finishing its moves — the score settles in a moment'},
  gameLabel:{ru:'Игра',en:'Game'},silaLabel:{ru:'Муха',en:'Fly'},
  lines:{ru:'Неон Линии',en:'Neon Lines'},tetcolor:{ru:'Тетколор',en:'Tetcolor'},
  newborn:{ru:'Новорождённая',en:'Newborn'},trained:{ru:'Обученная',en:'Trained'},
  more:{ru:'подробнее',en:'more'},
  about:{ru:'Играет грибовидное тело настоящей мухи: 4 064 клетки Кеньона из коннектома MaleCNS. Учатся только синапсы памяти, их двигает дофамин. Проводка от носа почти случайна — так и в природе.',
    en:'The player is the mushroom body of a real fly: 4,064 Kenyon cells from the MaleCNS connectome. Only the memory synapses learn, driven by dopamine. The wiring from the nose is almost random — as in nature.'},
  waiting:{ru:'ждёт старта',en:'waiting for the start'},
  finishing:{ru:n=>`доигрывает: ${n} ${ru1(n,'ход','хода','ходов')} до конца`,en:n=>`finishing: ${n} ${n===1?'move':'moves'} left`},
  notStarted:{ru:'Поединок не начался: ',en:'The duel did not start: '},stumbled:{ru:'Муха споткнулась: ',en:'The fly stumbled: '},
  youWin:{ru:d=>`Ты сильнее мухи на ${d}`,en:d=>`You beat the fly by ${d}`},flyWins:{ru:d=>`Муха сильнее на ${d}`,en:d=>`The fly wins by ${d}`},nehvat:{ru:n=>`До победы не хватило ${n} ${ru1(n,'очка','очков','очков')}`,en:n=>`${n} more ${n===1?'point':'points'} and you’d have won`},nichyaHint:{ru:'Одно очко — и победа',en:'One more point and you’d have won'},
  draw:{ru:'Ничья',en:'Draw'},
  rTime:{ru:'Минута вышла',en:'Time’s up'},rQuit:{ru:'Ты сдался',en:'You gave up'},rBoth:{ru:'Обе партии окончены',en:'Both games are over'},
  again:{ru:'Ещё раз',en:'Play again'},close:{ru:'Закрыть',en:'Close'},
  confirmGiveUp:{ru:'Сдаться? Партия ещё идёт.',en:'Give up? The game is still on.'},
  confirmLeave:{ru:'Уйти на сайт? Поединок ещё идёт — он пропадёт.',en:'Leave for the site? The duel is still on and will be lost.'},
  top10:{ru:'Топ-10',en:'Top 10'},toTop:{ru:'В ТОП',en:'ADD ME'},namePh:{ru:'имя для таблицы',en:'name for the table'},
  topNewborn:{ru:'С новорождённой — тренировка: в таблицу идут поединки с обученной мухой.',en:'A newborn fly is practice: only duels against the trained fly go into the table.'},
  topOff:{ru:'Таблица: ',en:'Table: '},topNA:{ru:'недоступна',en:'unavailable'},topDown:{ru:e=>`таблица сейчас недоступна (${e})`,en:e=>`the table is unavailable right now (${e})`},
  judging:{ru:'Судья пересчитывает партию по ходам…',en:'The judge is replaying your game move by move…'},
  rejected:{ru:'Судья не принял партию: ',en:'The judge did not accept the game: '},noAnswer:{ru:'нет ответа',en:'no answer'},
  canWin:{ru:m=>`Ты обыграл муху — запиши себя в таблицу (место ${m}).`,en:m=>`You beat the fly — put yourself in the table (place ${m}).`},
  cannot:{ru:(y,f)=>`Судья засчитал: ты ${y}, муха ${f}. В таблицу — только победа над мухой.`,en:(y,f)=>`The judge counted: you ${y}, fly ${f}. Only a win over the fly goes into the table.`},
  noName:{ru:'без имени',en:'no name'},empty:{ru:'пока пусто — будь первым',en:'empty so far — be the first'},
  topFail:{ru:'таблица не загрузилась: ',en:'the table did not load: '},
  saved:{ru:(m,ok)=>`Записано: ${m} место${ok?'':' — имя не прошло фильтр, записано без имени'}.`,en:(m,ok)=>`Saved: place ${m}${ok?'':' — the name did not pass the filter, saved without a name'}.`},
  notSaved:{ru:'Не записалось: ',en:'Not saved: '},
  // стартовый экран «Арена»
  vsYou:{ru:'ТЫ',en:'YOU'},vsAgainst:{ru:'против',en:'vs'},vsFlyG:{ru:'МУХИ',en:'THE FLY'},vsFly:{ru:'МУХА',en:'FLY'},
  vsYouSub:{ru:'играешь своей рукой',en:'you play with your own hand'},vsFlySub:{ru:'мозг дрозофилы · ждёт тебя',en:'a fruit fly’s brain · waiting for you'},
  lblGame:{ru:'Игра',en:'Game'},lblFly:{ru:'Какая муха',en:'Which fly'},
  linesSub:{ru:'Собери пять конфет в ряд',en:'Line up five candies'},tetSub:{ru:'Три цвета в линию — сгорают',en:'Three colours in a line burn away'},
  cardNewborn:{ru:m=>`не училась · ~${num(m,'ru')} ${ru1(Math.round(m),'очко','очка','очков')} за минуту`,en:m=>`never trained · ~${num(m,'en')} points a minute`},
  cardNewbornTet:{ru:m=>`не училась · обычно ~${num(Math.round(m/50)*50,'ru')}, бывает до тысяч`,en:m=>`never trained · usually ~${num(Math.round(m/50)*50,'en')}, sometimes thousands`},
  cardTrained:{ru:(g,m)=>`${num(g,'ru')} ${ru1(g,'партия','партии','партий')} · ~${num(m,'ru')} ${ru1(Math.round(m),'очко','очка','очков')} за минуту`,en:(g,m)=>`${num(g,'en')} games · ~${num(m,'en')} points a minute`},
  rule:{ru:'Минута. Ты слева, муха справа. Кто больше очков — тот победил.',en:'One minute. You on the left, the fly on the right. More points wins.'},
  ruleM:{ru:'Минута. Ты сверху, муха снизу. Кто больше очков — тот победил.',en:'One minute. You on top, the fly below. More points wins.'},
  play:{ru:'ИГРАТЬ',en:'PLAY'},
  // уровни обученной (Сергей 27.11)
  lblUroven:{ru:'Уровень обученной мухи',en:'Trained fly level'},
  // «Вырасти свою муху» (11.12)
  moya:{ru:'Твоя',en:'Yours'},
  cardMoya:{ru:(n,s)=>n?`${num(n,'ru')} ${ru1(n,'партия','партии','партий')} учёбы · ~${num(s||0,'ru')} за минуту`:'вырасти её сам — с нуля',en:(n,s)=>n?`${num(n,'en')} games of training · ~${num(s||0,'en')} a minute`:'raise it yourself, from zero'},
  rostVhod:{ru:(n,s)=>n?`▶ растить дальше · ${num(n,'ru')} ${ru1(n,'партия','партии','партий')} · ~${num(s||0,'ru')} ${ru1(Math.round(s||0),'очко','очка','очков')}`:'▶ вырастить свою муху',en:(n,s)=>n?`▶ keep raising · ${num(n,'en')} games · ~${num(s||0,'en')} points`:'▶ raise your own fly'},
  rostZag:{ru:g=>`Твоя муха · ${g}`,en:g=>`Your fly · ${g}`},
  rostStat:{ru:(n,s)=>`${num(n,'ru')} ${ru1(n,'партия','партии','партий')} · сейчас ~${num(s||0,'ru')} ${ru1(Math.round(s||0),'очко','очка','очков')} за минуту`,en:(n,s)=>`${num(n,'en')} games · now ~${num(s||0,'en')} points a minute`},
  rostPartiya:{ru:(p,o)=>`партия ${num(p,'ru')}: ${num(o,'ru')} ${ru1(Math.round(o),'очко','очка','очков')}`,en:(p,o)=>`game ${num(p,'en')}: ${num(o,'en')} points`},
  rostSled:{ru:(k,m,poln)=>poln?`дальше — догнать обученную (~${num(m,'ru')})`:`дальше — ур. ${k} (~${num(m,'ru')})`,en:(k,m,poln)=>poln?`next: catch the trained fly (~${num(m,'en')})`:`next: lvl ${k} (~${num(m,'en')})`},
  rostVsyo:{ru:'догнала всех мух — сразись с ней',en:'caught up with every fly — fight it'},
  rostNachalo:{ru:'Она играет сама и учится на каждой партии. Пунктир — другие мухи: догонит?',en:'It plays by itself and learns from every game. Dashed lines are other flies: will it catch up?'},
  rostPusk:{ru:'▶ РАСТИТЬ',en:'▶ RAISE'},rostDalshe:{ru:'▶ РАСТИТЬ ДАЛЬШЕ',en:'▶ KEEP RAISING'},rostPauza:{ru:'⏸ ПАУЗА',en:'⏸ PAUSE'},
  rostBoy:{ru:'⚔ СРАЗИТЬСЯ С НЕЙ',en:'⚔ FIGHT IT'},rostZanovo:{ru:'↺ заново',en:'↺ restart'},rostNazad:{ru:'← назад',en:'← back'},
  rostZanovoQ:{ru:'Стереть твою муху и вырастить с нуля? Её партии пропадут.',en:'Erase your fly and raise a new one from zero? Its games will be lost.'},
  rostSt0:{ru:'яйцо',en:'egg'},rostCel:{ru:(im,p)=>`${p}% → ${im}`,en:(im,p)=>`${p}% → ${im}`},rostCelVse:{ru:'выросла до конца',en:'fully grown'},rostSt1:{ru:'муха',en:'fly'},rostSt2:{ru:'неоновая муха',en:'neon fly'},
  rostMomLiniya:{ru:'Впервые собрала линию!',en:'First line ever!'},rostMomRyad:{ru:'Впервые сожгла ряд!',en:'First clear ever!'},
  rostMomRekord:{ru:n=>`Новый рекорд: ${num(n,'ru')}!`,en:n=>`New record: ${num(n,'en')}!`},
  rostDoskaUsk:{ru:(p,x)=>`партия ${p} · ×${x}`,en:(p,x)=>`game ${p} · ×${x}`},rostDoskaReal:{ru:p=>`партия ${p} · темп поединка`,en:p=>`game ${p} · duel speed`},
  rostDoskaOchki:{ru:n=>`${num(n,'ru')} ${ru1(n,'очко','очка','очков')}`,en:n=>`${num(n,'en')} pts`},rostDoskaZhdi:{ru:'сейчас покажет партию…',en:'about to show a game…'},
  rostVeha:{ru:k=>`Твоя муха догнала ур. ${k}!`,en:k=>`Your fly caught up with lvl ${k}!`},rostVehaPoln:{ru:'Твоя муха догнала обученную!',en:'Your fly caught up with the trained one!'},
  rostLiniyaPoln:{ru:'обученная',en:'trained'},rostOs:{ru:'партии учёбы →',en:'training games →'},
  rostOshibka:{ru:'учёба остановилась — обнови страницу',en:'training stopped — reload the page'},
  flyLblM:{ru:n=>`твоя муха · ${num(n,'ru')} п.`,en:n=>`your fly · ${num(n,'en')} g.`},
urKor:{ru:k=>`ур. ${k}`,en:k=>`lvl ${k}`},
  urPodpis:{ru:(p,m,full)=>`${num(p,'ru')} ${ru1(p,'партия','партии','партий')} · ~${num(m,'ru')}`,en:(p,m)=>`${num(p,'en')} ${p===1?'game':'games'} · ~${num(m,'en')}`},
  cardTrainedLvl:{ru:'та же муха, разный опыт — выбери уровень',en:'the same fly, more or less experience — pick a level'},
  cardTrainedTet:{ru:'учится с одной партии — выбери уровень',en:'learns from a single game — pick a level'},
  dalshe:{ru:(k,m)=>`Попробуй обученную · уровень ${k} (~${num(m,'ru')} за минуту)`,en:(k,m)=>`Try the trained fly · level ${k} (~${num(m,'en')} a minute)`},
  tvoePole:{ru:'твоё поле',en:'your board'},flyLblO:{ru:'муха · обученная',en:'fly · trained'},flyLblN:{ru:'муха · новорождённая',en:'fly · newborn'},
  muhaVybyla:{ru:t=>`муха выбыла: доска забита на ${t}`,en:t=>`the fly is out: board full at ${t}`},tyVybyl:{ru:t=>`твоя доска забита на ${t}`,en:t=>`your board filled up at ${t}`},
  arena:{ru:'Арена мух',en:'Fly arena'},arenaSub:{ru:'мухи-пилоты в бою',en:'flies flying into battle'},vArenu:{ru:'В АРЕНУ',en:'TO THE ARENA'},
  pulse:{ru:'Pulse Arena',en:'Pulse Arena'},pulseSub:{ru:'боты-мухи в перестрелке',en:'fly-brained bots in a firefight'},vPulse:{ru:'В PULSE ARENA',en:'TO PULSE ARENA'},
  pulseZag:{ru:'Та же муха — с автоматом',en:'The same fly — with a rifle'},
  pulseTxt:{ru:'Боты Pulse Arena выбирают тактику мозгом мухи и учатся в каждом бою. Страница открывается сразу в бою глазами мухи-бота; «Войти в бой» — и ты против них.',en:'Pulse Arena bots pick their tactics with the fly brain and learn in every fight. The page opens mid-battle through a fly-bot’s eyes; press “Join the fight” to take them on.'},
  arenaZag:{ru:'Это та же муха — только в бою',en:'The same fly — now in battle'},
  arenaTxt:{ru:'Мозг мухи из поединка (грибовидное тело, коннектом MaleCNS) управляет самолётом. Четыре мухи-пилота учатся в каждом бою — против людей и друг друга.',en:'The fly brain from the duel (mushroom body, MaleCNS connectome) flies a plane. Four fly pilots learn in every battle — against people and each other.'},
  povtor:{ru:'▶ Повтор',en:'▶ Replay'},povtorX:{ru:n=>`повтор ×${n}`,en:n=>`replay ×${n}`},sohrRolik:{ru:'Сохранить ролик',en:'Save the video'},
  kartinka:{ru:'Картинка итога',en:'Result picture'},nazad:{ru:'Назад',en:'Back'},pishu:{ru:'Пишу…',en:'Recording…'},netZapisi:{ru:'Ролик тут не пишется',en:'Can’t record here'},
  tVse:{ru:'Всё время',en:'All time'},tDen:{ru:'Дуэль дня',en:'Duel of the day'},denZa:{ru:d=>`дуэль дня ${d.slice(8)}.${d.slice(5,7)}`,en:d=>`duel of ${d.slice(8)}.${d.slice(5,7)}`},
  denBanner:{ru:'Дуэль дня: один расклад на всех до полуночи, обученная муха. Попади в таблицу дня!',en:'Duel of the day: one layout for everyone until midnight, trained fly. Get into today’s table!'},
  // мысли мухи (mysli.mjs): что делает выбранный ход — по её датчикам
  mBomba:{ru:n=>`веду бомбу — снесёт ${n}`,en:n=>`steering the bomb — it will blast ${n}`},mPyaterka:{ru:'собираю пятёрку — сгорит!',en:'making five — it burns!'},
  mChetvyorka:{ru:'ставлю четвёртую в ряд — ещё одна, и линия',en:'fourth in a row — one more and it’s a line'},mTroyka:{ru:'строю ряд из трёх',en:'building a row of three'},
  mZhertva:{ru:n=>`разрываю свой ряд из ${n} — лучше хода не вижу`,en:n=>`breaking my own row of ${n} — I see nothing better`},
  mDzhoker:{ru:'двигаю волшебную — она подходит к любой',en:'moving the magic one — it fits any colour'},mRyadom:{ru:'ставлю к такой же',en:'putting it next to a match'},mMesto:{ru:'освобождаю место',en:'making room'},
  mKaskad:{ru:n=>`каскад! сгорит ${n}`,en:n=>`cascade! ${n} will burn`},mSzhigayu:{ru:n=>`сжигаю ${n} ${ru1(n,'клетку','клетки','клеток')}`,en:n=>`burning ${n} ${n===1?'cell':'cells'}`},
  mTesno:{ru:'стакан почти полон — спасаюсь',en:'the well is nearly full — saving myself'},mKSvoim:{ru:'кладу к своим цветам — готовлю тройку',en:'next to its colours — setting up three'},
  mDyra:{ru:'оставляю дыру — иначе хуже',en:'leaving a hole — anything else is worse'},mNizko:{ru:'кладу пониже',en:'keeping it low'},
  mVybrala:{ru:n=>`из ${n} ${ru1(n,'хода','ходов','ходов')} выбрала этот`,en:n=>`picked this from ${n} moves`},
  mMonetka:{ru:(k,n)=>`${k} из ${n} одинаково хороши — бросила монетку`,en:(k,n)=>`${k} of ${n} looked equally good — tossed a coin`},
  drug:{ru:'Вызвать друга',en:'Challenge a friend'},tot:{ru:'Тот же расклад',en:'Same layout'},drugSkopir:{ru:'Ссылка скопирована',en:'Link copied'},
  drugTekst:{ru:y=>`Я набрал ${y} против мухи с мозгом дрозофилы. Побьёшь на этом же раскладе?`,en:y=>`I scored ${y} against a fruit-fly brain. Can you beat it on the same layout?`},
  vyzovBanner:{ru:y=>`Тебя вызвали: ${y} ${ru1(y,'очко','очка','очков')} на этом раскладе. Побей!`,en:y=>`You’ve been challenged: ${y} points on this layout. Beat it!`},
  vyzovBannerBez:{ru:'Тебя вызвали на этот расклад. Покажи, как надо!',en:'You’ve been challenged on this layout. Show how it’s done!'},
  drugPobit:{ru:(y,d)=>`Вызов побит: ${y} против ${d}!`,en:(y,d)=>`Challenge beaten: ${y} vs ${d}!`},drugRavno:{ru:(y,d)=>`Вровень с вызовом: ${y} и ${d}`,en:(y,d)=>`Level with the challenge: ${y} and ${d}`},
  drugNe:{ru:(y,d)=>`До вызова не хватило ${d-y+1}: ${y} против ${d}`,en:(y,d)=>`${d-y+1} short of the challenge: ${y} vs ${d}`},
  moiLuchshiy:{ru:(d,g,s)=>`твой лучший: ${d>0?'+':''}${d} · ${g} ${ru1(g,'партия','партии','партий')}${s>0?` · побед подряд: ${s}`:''}`,en:(d,g,s)=>`your best: ${d>0?'+':''}${d} · ${g} ${g===1?'game':'games'}${s>0?` · wins in a row: ${s}`:''}`},
  razborMalo:{ru:d=>`Не хватило всего ${d}.`,en:d=>`Only ${d} short.`},
  razborVel:{ru:(c,v)=>`Ты вёл до ${c}-й секунды (до +${v}) — муха обошла в конце.`,en:(c,v)=>`You led until second ${c} (up to +${v}) — the fly overtook at the end.`},
  razborRyvok:{ru:(a,b,df,dy)=>`Разрыв набежал на ${a}–${b}-й секунде: муха +${df}, ты +${dy}.`,en:(a,b,df,dy)=>`The gap opened at seconds ${a}–${b}: fly +${df}, you +${dy}.`},
  noviyRekord:{ru:d=>`Новый личный рекорд: ${d>0?'+':''}${d}!`,en:d=>`New personal best: ${d>0?'+':''}${d}!`},
  seriya:{ru:n=>`Побед подряд: ${n}`,en:n=>`Wins in a row: ${n}`},free:{ru:'— свободно —',en:'— open —'},colName:{ru:'имя',en:'name'},colScore:{ru:'ты : муха',en:'you : fly'},testRows:{ru:'проверочные записи',en:'test rows'},topStart:{ru:'рекорд',en:'record'},
  smPole:{ru:n=>`муха ур. 1 — после ${n} ${n%10===1&&n%100!==11?'партии':'партий'} учёбы`,en:n=>`lvl 1 fly — after ${n} training game${n===1?'':'s'}`},smStop:{ru:'СТОП',en:'STOP'},smotret:{ru:'▶ смотреть бой мух',en:'▶ watch flies fight'},muhaUr:{ru:k=>`муха · ур. ${k}`,en:k=>`fly · lvl ${k}`},smObuch:{ru:d=>`Обученная сильнее на ${d}`,en:d=>`The trained fly wins by ${d}`},smUr:{ru:(k,d)=>`Муха ур. ${k} обыграла обученную на ${d}!`,en:(k,d)=>`The lvl ${k} fly beat the trained one by ${d}!`},smPodskaz:{ru:'Тот же расклад, ходов поровну. Сможешь лучше обеих?',en:'Same layout, same number of moves. Can you beat both?'},
  nikogo:{ru:'пока никого — будь первым',en:'nobody yet — be the first'},nikogoNov:{ru:'с новорождённой — тренировка, рекорд не пишется',en:'newborn fly is practice — no record'},
  topHint:{ru:'Обыграй муху — впишешь имя в таблицу',en:'Beat the fly — and put your name in the table'},
  topNewbornShort:{ru:'С новорождённой — тренировка, в таблицу не идёт',en:'The newborn fly is practice — it doesn’t go into the table'},
  bench:{ru:m=>`Обученная муха обычно набирает ~${num(m,'ru')} за минуту`,en:m=>`The trained fly usually scores ~${num(m,'en')} a minute`},
  padLeft:{ru:'Влево',en:'Left'},padCycle:{ru:'Цвета',en:'Colours'},padRight:{ru:'Вправо',en:'Right'},padDrop:{ru:'Бросить',en:'Drop'},
};
export function t(key,...a){const v=D[key];if(!v)return key;const s=v[LANG]??v.ru;return typeof s==='function'?s(...a):s}
// Статичные строки страницы: data-t → текст, data-t-aria / data-t-ph — подпись и подсказка.
export function applyStatic(root=document){
  for(const el of root.querySelectorAll('[data-t]'))el.textContent=t(el.dataset.t);
  for(const el of root.querySelectorAll('[data-t-aria]'))el.setAttribute('aria-label',t(el.dataset.tAria));
  for(const el of root.querySelectorAll('[data-t-ph]'))el.setAttribute('placeholder',t(el.dataset.tPh));
  document.title=t('title');}

// ── Его игры по-английски без правки его кода: строки, которые видны в поединке ──
const RAMKI={
  'СЧЁТ':'SCORE','ЛУЧШИЙ':'BEST','СЛЕДУЮЩИЕ':'NEXT','РЕКОРДЫ':'RECORDS','УРОВЕНЬ':'LEVEL','ЛУЧШИЙ НА ЭТОМ УСТРОЙСТВЕ':'BEST ON THIS DEVICE',
  'НОВАЯ ИГРА':'NEW GAME','ЗВУК: ВКЛ':'SOUND: ON','ЗВУК: ВЫКЛ':'SOUND: OFF','? КАК ИГРАТЬ':'? HOW TO PLAY','НА САЙТ':'MAIN SITE',
  'НЕОН':'NEON','ЛИНИИ':'LINES','РЕТРО-ГОЛОВОЛОМКА · 9×9':'RETRO PUZZLE · 9×9','Нажми «Начать».':'Press “Start”.',
  'НАЧАТЬ':'START','СТАРТ':'START','ЕЩЁ РАЗ':'PLAY AGAIN','ИГРА ОКОНЧЕНА':'GAME OVER','Выстраивай пять конфет в линию':'Line up five candies',
  'ПАУЗА':'PAUSE','ПРОДОЛЖИТЬ':'RESUME','КОЛОННА':'COLUMN','ГОРИЗОНТАЛЬНЫЙ БЛОК':'HORIZONTAL BLOCK',
  'Собери пять одинаковых конфет.':'Line up five of the same candy.','Конфета выбрана.':'Candy selected.','Эта конфета сейчас сгорает.':'This candy is burning now.',
  'Сначала выбери конфету.':'Pick a candy first.','Туда нет свободного пути.':'No free path there.','Конфета прыгает по найденному пути…':'The candy hops along the path…',
  'Появились три новые конфеты.':'Three new candies appeared.','Особая фишка в очереди. Смотри, что придёт.':'A special piece is coming. Watch the queue.',
  'Волшебная конфета растаяла.':'The magic candy melted.','Камень не сдвинуть. Собери линию рядом.':'A stone won’t move. Clear a line next to it.',
  'Пришли три конфеты. Собери первую пятёрку — +50':'Three candies arrived. Make your first five — +50',
  'Не цепляйся за ход — смотри, что он открывает.':'Don’t cling to a move — see what it opens up.','Спокойный ум замечает свободный путь.':'A calm mind notices the free path.',
  'Победа начинается с внимания к настоящему ходу.':'Winning starts with attention to this move.','Иногда лучший ход — сначала увидеть всё поле.':'Sometimes the best move is to see the whole board first.',
  'Отпусти неудачный ход и начни следующий чисто.':'Let a bad move go and start the next one clean.','Терпение освобождает пространство для решения.':'Patience makes room for a solution.',
  'ВОЛШЕБНАЯ КОНФЕТА':'MAGIC CANDY','Подходит к любому цвету. Живёт несколько ходов и тает — последние два мигает.':'Fits any colour. Lives a few moves, then melts — it blinks for the last two.',
  'БОМБА':'BOMB','Веди её куда хочешь: на месте она сносит всё вокруг себя. Единственное, что убирает камень без линии.':'Move it anywhere: where it lands it blasts everything around. The only way to clear a stone without a line.',
  'КАМЕНЬ':'STONE','Не двигается и рвёт ряд. Осыплется, если рядом сгорит линия. Или взорви его бомбой.':'Doesn’t move and breaks a row. Crumbles when a line burns next to it. Or blow it up with a bomb.',
  'Собирай три одинаковых цвета в линию.':'Line up three of the same colour.','Совпадение!':'Match!','Поле переполнено. Попробуй ещё раз.':'The well is full. Try again.',
  '♫ МУЗЫКА: ВКЛ':'♫ MUSIC: ON','♫ МУЗЫКА: ВЫКЛ':'♫ MUSIC: OFF','◉ ЗВУКИ: ВКЛ':'◉ SOUNDS: ON','○ ЗВУКИ: ВЫКЛ':'○ SOUNDS: OFF',
  'ЗА ВСЁ ВРЕМЯ':'ALL TIME','пока пусто':'empty so far','ВЛЕВО':'LEFT','ЦВЕТА':'COLOURS','ВПРАВО':'RIGHT','ШАГ':'STEP','БРОСИТЬ':'DROP',
  'ТАП: ЦВЕТА · ТАЩИ: ← → ПО КЛЕТКАМ · ↓ ВНИЗ':'TAP: COLOURS · DRAG: ← → BY CELLS · ↓ DOWN',
  '← → движение':'← → move','↑ сменить цвета':'↑ swap colours','↑ бросить':'↑ drop','↓ быстрее':'↓ faster','ПРОБЕЛ бросить':'SPACE drop','ПРОБЕЛ сменить цвета':'SPACE swap colours',
  '⇄ ПОМЕНЯТЬ':'⇄ SWAP','сменить цвета':'swap colours','бросить':'drop','ПРОБЕЛ':'SPACE','КЛАВИШИ':'KEYS','P / З — продолжить':'P — resume',
  'КИСЛОТНО!':'ACID!','ВОТ ЭТО ХОД!':'WHAT A MOVE!','НЕОН ГОРИТ!':'NEON’S ON FIRE!','ЖАРА!':'HOT!','ТРИ В РЯД!':'THREE IN A ROW!','90-е ЗВОНЯТ!':'THE 90s ARE CALLING!',
};
const RAMKI_RE=[
  [/^этап (\d+)$/,m=>`stage ${m[1]}`],[/^Линия! \+(\d+)(.*)$/,m=>`Line! +${m[1]}${tail(m[2])}`],
  [/^Волшебная конфета подошла! \+(\d+), из них 100 за неё(.*)$/,m=>`The magic candy fit! +${m[1]}, 100 of it for the candy${tail(m[2])}`],
  [/^Взрыв! Смело (\d+), \+(\d+)$/,m=>`Boom! Cleared ${m[1]}, +${m[2]}`],[/^Ход отменён, −(\d+)\. Осталось откатов: (\d+)\.$/,m=>`Move undone, −${m[1]}. Undos left: ${m[2]}.`],
  [/^ЭТАП (\d+)\. Теперь по (\d+) \S+ за ход\.$/,m=>`STAGE ${m[1]}. Now ${m[2]} candies per turn.`],[/^↶ ОТКАТ (\d+) · −(\d+)$/,m=>`↶ UNDO ${m[1]} · −${m[2]}`],
  [/^Счёт: (\d+)$/,m=>`Score: ${m[1]}`],[/^Каскад ×(\d+)!$/,m=>`Cascade ×${m[1]}!`],[/^КАСКАД ×(\d+)!$/,m=>`CASCADE ×${m[1]}!`],
  [/^Линия уничтожена: \+(\d+)$/,m=>`Line cleared: +${m[1]}`],[/^УРОВЕНЬ (\d+)!$/,m=>`LEVEL ${m[1]}!`],[/^(\d+) ОЧКОВ!$/,m=>`${m[1]} POINTS!`],
];
function tail(s){const m=/^ Камней осыпалось: (\d+)\.$/.exec(s||'');return m?` Stones crumbled: ${m[1]}.`:(s||'')}
function en(text){const k=text.trim();if(!k||!/[А-ЯЁа-яё]/.test(k))return null;let out=RAMKI[k];
  if(out===undefined)for(const [re,f] of RAMKI_RE){const m=re.exec(k);if(m){out=f(m);break}}
  return out===undefined?null:text.replace(k,out)}
// Подмена в рамке: обход текстовых узлов + наблюдатель за перерисовкой. Непереведённое остаётся как было.
export function frameEnglish(win){try{const doc=win.document;if(!doc||doc.__muhaEn)return;doc.__muhaEn=true;doc.documentElement.lang='en';
  const fix=node=>{if(node.nodeType===3){const v=en(node.nodeValue);if(v!==null&&v!==node.nodeValue)node.nodeValue=v;return}
    if(node.nodeType!==1)return;const w=doc.createTreeWalker(node,4);for(let n=w.nextNode();n;n=w.nextNode()){const v=en(n.nodeValue);if(v!==null&&v!==n.nodeValue)n.nodeValue=v}};
  fix(doc.body);new win.MutationObserver(list=>{for(const m of list){if(m.type==='characterData')fix(m.target);else m.addedNodes.forEach(fix)}}).observe(doc.body,{subtree:true,childList:true,characterData:true})}catch{}}
