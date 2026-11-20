# FlyBox X v27.1 — игры по одной кнопке

## Как подключить игру

1. Запусти `START.command`.
2. На главной Project Brain нажми **`➕ ПОДКЛЮЧИТЬ ИГРУ`**.
3. macOS откроет Finder — выбери корневую папку игры.
4. FlyBox сам ищет `index.html`, `start*.html`, `START.command`, `start.sh`, `package.json` и похожие точки входа.
5. Если найден HTML entrypoint, игра появляется прямо в верхнем меню FlyBox и автоматически открывается внутри iframe.
6. Если имя/путь похожи на Tetris, включается Tetris auto-profile: `← → ↻ ↓ Space`, визуальный state и proxy reward за снижение высоты/плотности поля и похожие на очистку линии изменения.
7. Подключённые пути хранятся в `~/.flybox-x/external-games.json`, поэтому переживают новые ZIP/версии FlyBox.

## Важно

Одной папки достаточно для запуска и базового визуального обучения HTML/Canvas-игр. Это не означает, что FlyBox автоматически понимает правила любой неизвестной игры. Generic-профиль учится по наблюдаемым изменениям экрана; для точного score/reward сложной игры позже можно добавить нативный `FlyBoxGame` adapter.

Если в папке есть только `START.command`/`start.sh`/`npm start`, FlyBox умеет запустить процесс, но не может автоматически встроить внешний нативный процесс в iframe и видеть его canvas без отдельного bridge.

## Проверки

- `npm test` — PASS
- `npm run preflight` — PASS
- `npm run test:cns` — PASS
- REAL MaleCNS — 211,577 neurons / 25,568,639 edges
- External Tetris test folder → register → profile=tetris → HTML injection → FlyBox adapter — PASS
