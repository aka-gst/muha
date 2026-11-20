# Game Adapter SDK v2 · FlyBrain v47

Цель: подключать новую браузерную игру без второго мозга, solver или встроенного autoplay.

## Главный контракт

Игра может объявить `window.FlyBoxBridge` до загрузки `/external-adapter.js`.

Минимум:

```js
window.FlyBoxBridge = {
  actions: [
    {id: 'left', label: 'влево'},
    {id: 'right', label: 'вправо'},
  ],
  async observe() {
    return {
      ready: true,
      features: [/* числа */],
      context: 'короткое описание состояния',
      summary: 'что реально видно в игре',
      terminal: false,
    };
  },
  async act(actionIndex) {
    // только выполнить выбранное FlyBrain действие
    return {applied: true};
  },
  async evaluate(prev, actionIndex, next, actionResult) {
    // reward только из фактического результата игры
    return {reward: 0, success: false, performance: 0, terminal: false, summary: '...'};
  },
};
```

FlyBox автоматически завернёт этот environment bridge в `FlyBoxGame`. Решение всегда принимает ONE FlyBrain.

## Запрещено в environment adapter

- выбирать «лучшее» действие;
- вызывать solver/recommend/autoplay;
- подмешивать готовую policy;
- выдавать будущий state в observation;
- считать вызов input успешным без изменения игрового state;
- считать visual pixel delta доказательством прохождения задачи.

## Generic visual fallback

Если `FlyBoxBridge` отсутствует, внешний HTML всё ещё можно открыть через generic visual adapter. Этот режим помечается `visual-experimental`: он полезен для первичной разведки управления, но не считается доказанным game-learning contract.

## Как доказать обучение

1. `ZERO TEST` — random/frozen.
2. `TRAIN` — реальные transitions и gradient updates.
3. `LEARNED TEST` — frozen/greedy.
4. Сравнить одинаковые episode/seed, когда среда поддерживает seed.
5. Сохранить результат и повторить после restart.
