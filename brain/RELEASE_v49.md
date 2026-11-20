# v49 — Auto-Game Curriculum

- Runtime reward proof для auto-connected HTML игр: static score hint больше не разрешает обучение сам по себе.
- Policy-risk (`autoplay/solver/recommendMove/...`) блокирует generic training.
- Dynamic DOM buttons становятся actions ONE FlyBrain.
- Live learning curve по реальным outcomes; явно не считается доказательством.
- x32 Turbo Replay использует только существующие реальные transitions.
- Command Center получил прямую кнопку `ДОБАВИТЬ HTML-ИГРУ → FLYBRAIN`.
- Endpoint `/api/flybrain/learning-curve?mode=...` для диагностики.
- ONE FlyBrain, bundled Minecraft, Core Agent Platform и отсутствие HexGL сохраняются.
