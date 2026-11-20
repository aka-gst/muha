# Jev + Lava + Project Brain v34 — Real Neon Evidence

Дата: 30.09.2026

## Цель этого инкремента

Продолжить v33 без смены архитектуры и закрыть следующий кусок приоритета из handoff: сделать Neon Lines наблюдаемым как реальную игру, отделить реальные игровые доказательства от SIM benchmark и сохранить переходы обучения в replay/evidence.

## Что изменено

### FlyBox / Neon Lines

- Нативный адаптер остаётся DOM/game-state-first: состояние читается из `__FlyBoxLinesBridge`, а действие проходит через те же два вызова `handleCell`, что и видимый пользовательский ход.
- Каждый outcome теперь содержит компактный replay transition: `state → action → reward → nextState → done`.
- Состояние доски сохраняется компактной строкой из 81 клетки; action содержит `from`, `to`, macro strategy и `policySource`.
- Источник решения различается как `sim-prior`, `q`, `explore` или `blend`. Jev не объявляется источником микроклика: он остаётся meta-controller.
- Исправлен `pathLength` legal move: теперь хранится реальная BFS-длина маршрута вместо постоянного `0`.
- При завершении партии адаптер публикует `game-lines-episode-complete` с настоящими `score`, `lines`, `turns`, `invalidMoves`, `scoringMoves` и версией policy.

### Live evidence

- Добавлен постоянный store `data/neon-lines-live-episodes.ndjson` (создаётся только во время работы пользователя, не включён с тестовыми данными в ZIP).
- `GET /api/neon-live/status` считает только завершённые реальные браузерные партии.
- Минимальный порог evidence — 50 партий текущей policy version.
- Даже после 50 партий интерфейс не объявляет обучение доказанным без сопоставимого baseline.
- SIM benchmark остаётся отдельным и не попадает в live evidence.

### Debug overlay

Для Neon Lines добавлена панель `REAL LOOP · DEBUG` рядом с игровым полем. Она показывает:

- текущее 9×9 состояние;
- выбранный `from → to`;
- legal/rejected;
- источник policy;
- reward;
- score before → after;
- lines before → after;
- прогресс реальных завершённых партий `N/50` и последние результаты.

### Project Brain dedupe

- Новая задача сравнивается по нормализованному fingerprint: project + Unicode-normalized text + whitespace/punctuation normalization.
- Старые открытые точные дубли при старте не удаляются, а переводятся в `duplicate` с `duplicateOf`.
- Pending/copy Lava items, принадлежащие таким дубликатам, переводятся в `superseded`, а не считаются выполненными.
- История задач не стирается.

## Что проверено

`npm run test:release`:

- shipped lean-release files присутствуют;
- syntax check ключевых JS/MJS;
- Neon native solver: legal routes, 50-point line, blocked route, 5 strategies;
- SIM benchmark детерминирован и не пишет игровые данные;
- маркеры real replay/evidence присутствуют;
- bridge использует реальный `handleCell` path;
- live evidence endpoint и task dedupe присутствуют;
- UI отделяет REAL evidence от SIM benchmark.

Дополнительный Chromium DOM-harness без сети:

- выполнено 3 последовательных реальных bridge move;
- каждый дал `applied=true`, `turnDelta=1`;
- поле содержит 81 DOM cell;
- replay transition содержит 81-клеточный state и nextState;
- policy source переключался `sim-prior → q`;
- JavaScript page errors: 0.

Project Brain API dedupe smoke:

- две строки одной задачи с отличиями только в пунктуации/пробелах вернули один task ID;
- второй запрос получил `duplicate=true`.

Gateway:

- Python source compile: PASS;
- pytest в текущем dev-контейнере не был выполнен, потому что отсутствует dev-зависимость `allure` (`ModuleNotFoundError`). Это не засчитывается как PASS.

## Что НЕ доказано

- Нельзя утверждать, что Муха уже научилась Neon Lines: в новой live evidence базе релиза нет 50 реальных завершённых пользовательских партий.
- SIM benchmark не считается доказательством обучения.
- Jev не считается источником игровых микродействий и не объявляется online без реального provider status.
- Lava не считается автоматическим исполнителем: остаётся lifecycle/manual evidence path.
- GitHub/Codex в этом инкременте не изменялись и никакой commit/PR не заявляется.

## Следующий технический этап

1. На пользовательском Mac накопить минимум 50 реальных партий policy v34.
2. Проверить invalid moves = 0 или разобрать каждый invalid по transition evidence.
3. Добавить Evaluation Arena: фиксируемый baseline rule heuristic и learned policy на сопоставимых seed/initial-state наборах там, где игра позволяет воспроизводимость.
4. Сравнивать распределение real score/median/lines, а не внутренний Q signal.
5. Только после доказуемого live улучшения расширять автоматический action lifecycle Lava/Codex.
