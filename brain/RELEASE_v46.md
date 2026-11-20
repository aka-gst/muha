# v46 · Accelerated FlyBrain

Build: `46.0.0-accelerated-flybrain`

## What changed

- ONE FlyBrain remains the only policy/learner. No MaleCNS, Neon solver, hidden recommender, or imported external policy in the decision path.
- Clear UI split:
  - **РЕЗУЛЬТАТ ИГРЫ** = evidence-weighted measured performance.
  - **ОБУЧЕНИЕ СЕТИ** = real gradient work over real transitions.
  - **РЕАЛЬНЫЕ ИСХОДЫ** = confirmed environment transitions.
  - **GRADIENT UPDATES** = optimizer steps.
- Learning acceleration selector: `x1 REALTIME`, `x4 REPLAY`, `x12 FAST REPLAY`.
  - Acceleration never invents actions, rewards, games, or outcomes.
  - It only replays already observed real transitions more times through the neural Q network.
- Added one-click `LEARNED TEST` frozen policy for visual comparison against TRAIN/ZERO.
- Tetris now scales to the actual iframe height; the bottom of the board should remain visible.
- Trading replaced by an app-owned paper-trading environment:
  - no real money/API;
  - actions HOLD/LONG/SHORT/CLOSE;
  - observation uses only past returns, volatility, position and P&L;
  - reward comes from real simulated equity change minus transaction cost;
  - no future-price hint or built-in strategy.
- Robot replaced by **Spider Arena**:
  - spider hunts fleeing flies;
  - hostile wasps chase and damage it;
  - energy/health pickups, waves, kills and score;
  - primitive actions only: forward, left, right, bite, dash;
  - FlyBrain chooses the action.
- Racing/HexGL remains retired.
- Minecraft remains bundled/self-contained.

## Important semantics

Knowing that `W` means forward, `Space` means jump, or that a Neon move is legal is **motorics/environment affordance**, not learned strategy. After a full brain reset, random exploration can therefore immediately move, jump, rotate a cube, or move a legal ball. The learned part is which primitive action to choose in a given state to improve reward.

## Release gates

- accelerated replay: same number of real outcomes, different gradient-update counts;
- paper-trading runtime transition test;
- Spider Arena runtime transition test;
- no hidden solver/MaleCNS in new owned environments;
- Tetris viewport contract;
- ZERO vs LEARNED evaluation;
- real server persistence;
- AGO/EIE/CapaTrail regression suites;
- Core Agent Platform, Jev/Lava/Gateway contract regressions.
