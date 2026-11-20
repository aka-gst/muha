# v49 Auto-Game Onboarding

Цель: пользователь выбирает папку локальной HTML-игры, а FlyBox сам пытается подготовить среду для ONE FlyBrain без импорта чужой стратегии.

## Pipeline
1. Finder выбирает папку.
2. Server ищет `index.html`/`start*.html`/`game*.html` и читает ограниченный набор HTML/JS файлов.
3. Static discovery извлекает кандидаты управления (клавиши), reward-сигналы (`score`, `lines`, `lives`, `health`, `progress`, `distance`, terminal) и policy-risk (`autoplay`, `solver`, `recommendMove`, ...).
4. Игра открывается через loopback proxy и получает generic adapter. Adapter дополнительно обнаруживает видимые DOM-кнопки как допустимые действия.
5. ONE FlyBrain может исследовать действия сразу, но **обучение весов заблокировано**, пока runtime не докажет реальное изменение score/lives/progress/distance/terminal.
6. Если source содержит policy-risk, обучение блокируется независимо от reward до ручной проверки.
7. Для сложных игр можно добавить `window.FlyBoxBridge` (`observe/actions/act/evaluate`); стратегия всё равно остаётся у ONE FlyBrain.

## Что не считается доказательством
- слово `score` в исходнике;
- изменение пикселей canvas;
- наличие клавиш;
- gradient updates сами по себе;
- один удачный эпизод.

## Что считаем обучением
- TRAIN получает реальные transitions и gradient updates;
- live curve показывает направление изменения последних реальных outcomes;
- окончательное доказательство: frozen ZERO против frozen LEARNED на сопоставимых эпизодах.
