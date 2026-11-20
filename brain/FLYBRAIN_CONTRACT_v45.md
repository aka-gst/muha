# FlyBrain v45 — single learner contract

FlyBox has exactly one decision learner: `flybrain-dqn-local/1`.

## Boundary

Game adapters may only:
- observe real environment state;
- enumerate primitive/legal actions;
- execute the selected primitive action;
- evaluate the real before/after state and return reward/performance/done.

Game adapters must not contain an action recommender, solver, hidden policy, task-specific Q table, MaleCNS decision path, or autoplay that chooses actions for FlyBrain.

## State

One engine, separate per-game weights/replay buffers. State persists in `data/flybrain.json` and the stable browser namespace `flybox-one-flybrain`.

The v45 browser layer can migrate the old v44 ONE-FlyBrain namespace. It does not migrate pre-v44 external/MaleCNS/solver brains.

## Policies

- TRAIN: epsilon-greedy FlyBrain; updates weights from real transitions.
- ZERO: random legal primitive action; frozen; no learning.
- LEARNED: greedy FlyBrain; frozen; no learning.

## Evidence

`success` is not an intended action. It is a verified real state change or task-specific achievement from the adapter's `evaluate(before, action, after)` result.
