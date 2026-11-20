# v41 · Input Truth

## Почему релиз понадобился
Диагностика v40 показала, что Tetris имел 0 FlyBox decisions/outcomes, Minecraft имел 13/13 failures при неизменных position/yaw, Rhythm FlyBox работал, но пользовательский input не попадал в игру, а Neon TRAIN всё ещё делегировал конкретный ход готовому `recommend()` solver.

## Исправлено
- Neon: solver только в BASE; TRAIN начинает с нулевых weights и учит конкретный legal move по реальному score/lines.
- Reset FlyBox вызывает adapter `resetLearning()`, поэтому очищаются и Q, и Neon real-move model.
- Tetris: observe-only adapter upgraded в keyboard-agent `left/right/rotate/drop/down`, reward от score/lines.
- Minecraft: native no-op -> DOM keyboard/mouse fallback -> повторный observable state check.
- Rhythm: focus + ручные A/S/D/F и стрелки.
- Flight: ручные стрелки напрямую через реальные FlyBoxGame actions + state-delta check.
- Racing/HexGL удалён из primary UI/canonical inventory.

## Что НЕ заявляется
- Minecraft не называется исправленным на Mac до фактического изменения real position/yaw после fallback.
- Flight не называется обученным: v40 имел 1 success на 20 outcomes.
- Tetris keyboard bridge проверен synthetic smoke, но реальная heavy runtime остаётся из существующей локальной установки.
