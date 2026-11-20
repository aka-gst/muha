# v47 · COMMAND CENTER + FLYGYM TASKS

## Project Brain
- Главная вкладка объясняет pipeline: Brain → Jev → Executor → Verify → Memory.
- Верхняя панель показывает открытые задачи, Jev/fallback, Lava queue, verified results и verified memory.
- Быстрые кнопки ведут к цели, approvals, QA/evidence и capability policy.

## FlyBox / ONE FlyBrain
- ONE FlyBrain остаётся единственным decision learner.
- Добавлен Game Adapter SDK v2: внешняя браузерная игра может объявить `window.FlyBoxBridge` с `actions/observe/act/evaluate`.
- Generic visual adapter остаётся только experimental fallback и не считается доказанным game-learning contract.
- Добавлены app-owned среды:
  - Odor Hunt — поиск еды по левому/правому запаховому сенсору.
  - Fly Follow — преследование движущейся мухи и удержание дистанции.
- Новые среды не содержат solver/autoplay/MaleCNS.

## Research inspiration
См. `FLY_RESEARCH_v47.md`: FlyGym/NeuroMechFly, olfaction, plume tracking, complex terrain, fly-following-fly, path integration и conditioning как семейства задач. Готовые policy/brains из этих проектов не импортируются.

## Архитектурная граница
«Любая игра» требует environment contract. ONE FlyBrain может быть одинаковым для всех игр, но сама игра должна дать наблюдаемое state, допустимые actions и честный reward. Для локальных HTML-игр это теперь минимальный `FlyBoxBridge`.
