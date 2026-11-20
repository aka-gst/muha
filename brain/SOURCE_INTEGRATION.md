# FlyBox X v24.3 — карта upstream-интеграций

Этот файл фиксирует, какие присланные исходники реально используются в runtime v24.3 и где находится FlyBox bridge.

## MaleCNS / fly-in-a-tetris

- Полный официальный `malecns-data-v1.0.zip` распакован в `data/malecns/`.
- `core/cns.js` загружает neurons metadata и полный CSR graph и строит sensory/motor readout по реальным связям.
- `games/brain/` использует viewer из `fly-in-a-tetris`.
- Proxy не считается рабочим режимом: controller ждёт `REAL GRAPH`.

## Doom / tomb-engine

- Runtime: `games/doom/`.
- Используется GZDoom WASM/worker из присланного tomb-engine.
- FlyBox adapter: `games/doom/flybox-adapter.js`.
- Observation: compact visual sectors + stuck/progress state.
- Action: forward/turn/use/forward-fire через реальный input path.
- Reward: продвижение/новый путь; выстрел без доказанного результата не награждается.

## ClassiCube

- Runtime: `games/classicube/ClassiCube.js` + `static/default.zip`.
- В Emscripten runtime добавлен `globalThis.FlyClassiCubeNative`.
- Native bridge использует `_MapNativeKey`, `_Input_Set`, `_Pointer_SetPressed`, читает current-player x/y/z/pitch/yaw из heap и меняет yaw/pitch непосредственно в реальных полях player state. Неэкспортированный `_Camera_OnRawMovement` больше не вызывается.
- Adapter: `games/classicube/flybox-adapter.js`.
- DOM keyboard fallback удалён из нормального пути: отсутствие native bridge считается ошибкой.

## HexGL

- Runtime: `games/hexgl/` из `HexGL-master.zip`.
- Adapter напрямую работает с `window.hexGL.components.shipControls` и collision-map.
- Speed governor снижает скорость перед плохим center/ahead; learner обучает прежде всего steering.

## WebOsz

- Runtime: `games/rhythm/` из `WebOsz-main.zip`.
- Bridge вызывает настоящий hit path и читает реальные MAX/300/100/50/MISS/accuracy.
- Решение FlyBox происходит только возле timing-window ноты, чтобы learner не «исследовал» за сотню миллисекунд до hit window.

## rubik-js

- Runtime: `games/rubik/`.
- Используется настоящая модель кубика и реальные повороты.
- Curriculum детерминированный, состояния повторяемые; после нескольких visits Q получает приоритет над CNS prior.

## TheTradingGame

- Runtime: `games/trade/`.
- `flybox-market-patch.js` генерирует следующую свечу независимо от ответа мухи, затем оценивает UP/DOWN prediction.
- UI показывает prediction, actual market direction, WIN/LOSS и P/L.

## mithi/hexapod

- Core исходники находятся в `games/hexapod/core/`.
- Runtime использует настоящие `VirtualHexapod`, Linkage/orientation solver и ground-contact geometry.
- Поворот награждается только если уменьшает angular error к цели; стабильность сама по себе не создаёт reward.

## JS Paint

- Runtime: `games/paint/` из `jspaint-master.zip`.
- FlyBox работает с настоящим editor canvas/tool state через `FlyPaintNative`.

## vibez.surf

- Исходник: `third_party/vibez.surf/`.
- Патч предоставляет direct `flySetAxis` bridge.
- Исправлены URL встроенного аудио и `spaceship.obj`; Vercel analytics удалён из локального runtime.
- Так как исходный ZIP не содержит `dist`/`node_modules`, `BUILD_UPSTREAM.command` собирает его на Mac. До успешной сборки fake substitute не запускается.

## web-synth

`web-synth-main.zip` сохранён как изученный upstream, но отдельный synth-mode в текущих 11 режимах FlyBox не включён; он не маскируется самодельной заменой.

## Комната / FlyBox native 3D

- `games/room/index.html` — отдельная WebGL 3D-среда с объёмными препятствиями, высотой, курсом, моделью мухи и следящей камерой.
- Контексты дискретны по направлению цели, высоте, дистанции и препятствию впереди.

## Brain / Tetris

- `games/brain/` — присланный `fly-in-a-tetris` viewer/autopilot.
- Embedded FlyBox принудительно включает `FlyTetrisAPI.setAutopilot(true)`.
- Полный MaleCNS читается из центрального `/data/malecns/`; отдельная копия 75 МБ внутри игры не нужна.
