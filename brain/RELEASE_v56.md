# v56 — Школа Мухи + Adaptive Play в одном релизе

05.10.2026. Слово Сергея: «сделай из этого одно, да». До этого от v52 росли две ветки, не знавшие друг о друге:

- **v53** — Школа Мухи (`core/school.js`): муха сама проходит все игры, доказывает «до → после», ведёт дневник; правда наград в 10 играх.
- **v55-adaptive-play** (архив с Рабочего стола 04.10) — Insight Engine «что муха поняла» без LLM (`core/insights.js`),
  AI Аналитик (`core/companion-learner.js`), LLM-объяснитель через Local Agent Gateway, SDK адаптеров с проверкой
  на скрытую политику (`core/game-adapter-validator.js`), контракт для Biplanes.

v56 = оба. Мозг — `learner.js` v53, строка `BUILD` новая. Как сливали и что проверено — `../../IMPORT-MANIFEST.json`.

Запуск: `___START Jev + Lava.command` в корне релиза, или `npm start` отсюда. Проверки: `npm test` (13 смоуков),
`npm run test:server`, `npm run test:http-gates`; `test:release` требует `pytest` в системном питоне.
