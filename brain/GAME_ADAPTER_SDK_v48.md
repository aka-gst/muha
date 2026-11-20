# Game Adapter SDK v48 — Folder Auto-Adapt

## Goal

Default path: choose a local HTML game folder. FlyBox finds an entrypoint, scans source for likely controls and measurable outcome signals, launches it under the local server, and attaches ONE FlyBrain.

The environment may expose motor affordances and measurable game state. It must not choose the action for FlyBrain.

## Auto-discovery

FlyBox scans a bounded amount of local HTML/JS/TS source and attempts to infer:

- entrypoint (`index.html`, `play*.html`, `game*.html`, etc.);
- keyboard actions (arrows, WASD, Space, Enter, common action keys);
- measurable outcome hints (`score`, `points`, `lines`, `lives`, `health`, `level`, `progress`, `kills`, game-over text);
- obvious built-in player policy markers (`autoplay`, `solver`, `recommendMove`, etc.).

The scan produces an adapter draft with confidence and `learningReady`.

If actions are found but reward is not measurable, the game can still be opened and explored, but FlyBrain training is disabled for that generic adapter. The UI says `REWARD NOT PROVEN` instead of claiming learning.

## Explicit bridge (preferred)

For reliable learning, a game can define `window.FlyBoxBridge` before the injected adapter:

```js
window.FlyBoxBridge = {
  actions: [
    {id: 'left', label: 'Left'},
    {id: 'right', label: 'Right'},
    {id: 'jump', label: 'Jump'},
  ],
  async observe() {
    return {features: [/* numeric observations */], context: '...', terminal: false};
  },
  async act(actionIndex) {
    // execute exactly the requested primitive action
    return {applied: true};
  },
  async evaluate(before, actionIndex, after, actionResult) {
    return {reward: 0, success: false, performance: 0, terminal: false, summary: ''};
  },
  async reset() {}
};
```

Decision always belongs to ONE FlyBrain. The bridge is an environment adapter, not an agent.

## Policy purity

Default is `TRAIN · ONE FLYBRAIN` with no solver, MaleCNS, connectome readout, task heuristic, or built-in autoplay used for the player's decisions.

Reference/baseline policies may be added later only as explicit opt-in evaluation modes. They must never become the default training source.

## Evidence levels

1. **Bridge v2 / explicit reward** — preferred and eligible for learning evidence.
2. **Auto adapter / measurable DOM reward** — provisional; inspect and verify.
3. **Visual experimental** — exploration only; not evidence of skill until a real reward signal is provided.
