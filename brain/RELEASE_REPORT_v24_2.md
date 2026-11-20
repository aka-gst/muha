# FlyBox X v24.3 — исправления по реальной диагностике Chrome

## Что показал присланный diagnostic JSON

1. `games/room` падал сразу: `Cannot set properties of undefined (setting 'wing')`. Причина — код использовал `Mesh.userData`, которого нет в поставляемом Three.js r53.
2. `games/rhythm` падал на старте: `Cannot read properties of null (reading 'addEventListener')`. Причина — русификация случайно переименовала DOM-id `closeKeybindsOverlay`, а upstream `main.js` продолжал искать исходный id.
3. `games/surf` не был игрой: adapter всегда возвращал `ready:false` и `ожидает сборку`. Поэтому там было 0 решений и 0 исходов.
4. При быстром переключении режима старый `attach()` мог позднее записать ложный `adapter-missing` для уже закрытой игры.
5. REAL MaleCNS, IndexedDB и сервер в диагностике были исправны; блокирующие ошибки были именно в runtime игр.

## Что изменено

- 3D-комната переведена на r53-совместимые свойства крыла; убран `Vector3.setScalar`, которого нет в этой версии Three.js.
- WebOsz DOM-id восстановлен; добавлена проверка, запрещающая русификации менять технические id.
- Музыкальный полёт больше не зависит от npm/vibez build: локальная 3D-сцена, видимая муха, локальная музыка, WebAudio spectrum, три обучаемые линии и объективный reward встроены в релиз. Исходник vibez.surf сохранён отдельно.
- `START.command` больше не тратит первый запуск на npm-сборку музыкального полёта.
- stale `attach()` больше не увеличивает счётчик ошибок после переключения режима.
- Добавлены regressions именно на четыре проблемы выше и inline-runtime smoke для 3D-комнаты/полёта.

## Проверки

- `npm test` — PASS
- `npm run preflight` — PASS
- `npm run test:cns` — PASS, 211 577 neurons / 25 568 639 edges
- `games/brain/test/smoke.js` — PASS, Tetris autopilot: 400 pieces / 159 lines / no game over
- `games/brain/tools/e2e_check.js` — PASS с полным MaleCNS
- WebOsz page initialization smoke в Chromium `set_content` — без JS exceptions

Полноценную HTTP-навигацию Chromium к `127.0.0.1` в текущей среде блокирует административная политика браузера (`ERR_BLOCKED_BY_ADMINISTRATOR`), поэтому фактический пользовательский diagnostic JSON остаётся главным browser-runtime источником.
