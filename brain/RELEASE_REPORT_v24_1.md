# FlyBox X v24.3 — отчёт по доводке

Основа исправлений — пользовательский v23 flight recorder и local learner state. В v23 были подтверждены: падение ClassiCube actions из-за неэкспортированного camera API, `lightweight-charts: Value is null` в Trading, почти уникальные состояния Rubik, ухудшение HexGL при высокой скорости и отсутствие outcomes в Minecraft.

## Исправлено

- ClassiCube native bridge больше не вызывает `_Camera_OnRawMovement`; камера меняется через реальные yaw/pitch поля player heap.
- WebOsz принимает decision только около hit-window, а exploration уменьшается на уровне знакомого контекста.
- Rubik переведён на повторяемый curriculum с детерминированным expected move и терминальным штрафом за неправильный ход.
- Trading фильтрует невалидные OHLC/time и показывает прогноз/факт/P&L.
- HexGL reward и speed governor ориентированы на прохождение трассы, а не максимальный газ.
- Doom имеет отдельный combat context и reward для полезной стрельбы только при доказанном уменьшении угрозы.
- Комната заменена на настоящую 3D-навигацию с курсом, высотой, препятствиями, следящей камерой и моделью мухи.
- Робот получил уровни, еду, энергию, здоровье, врагов, атаку и условие выхода.
- В игровых режимах добавлена видимая муха; Doom/Tetris/room/robot рисуют собственную модель, остальные используют общий лёгкий overlay-agent.
- Brain/Tetris русифицирован и автопилот принудительно включается в embedded FlyBox. Исправлен найденный при финальном проходе regression с неправильным API-идентификатором после русификации.
- В интерфейсе одна кнопка `СКАЧАТЬ ДИАГНОСТИКУ`; журнальные названия отображаются по-русски, а raw event IDs сохраняются внутри файла.
- Основная страница и embedded Brain фиксированы по высоте и не должны прокручивать весь документ; длинная телеметрия прокручивается только внутри правой панели.

## Приёмочные проверки

- полный официальный MaleCNS: 211 577 нейронов / 25 568 639 связей;
- REAL graph gate и state-dependent readout;
- learned Q override реального MaleCNS;
- controller E2E trace до browser-save/server trace;
- server stress 120 state/log writes;
- ClassiCube native bridge invariants;
- 3D room geometry/heading;
- robot VirtualHexapod 6/6 ground contacts;
- Tetris smoke: 400 фигур, контрольный прогон 159 очищенных линий без game over;
- Brain REAL-data E2E: полный CSR + Brain3D propagation.

## Что не маскируется как готовое

`vibez.surf` требует npm-сборки, потому что присланный upstream ZIP не содержит готовый `dist`. Fake substitute отсутствует.
