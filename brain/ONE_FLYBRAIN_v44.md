# v44 · ONE FLYBRAIN

## What changed
FlyBox has one decision/learning engine: `flybrain-dqn-local/1`.

The engine is local, dependency-free JavaScript and uses the same transition contract for every game:

`state + legal actions -> action -> reward -> next state -> done`

Each game has a separate mode head/replay buffer inside one FlyBrain state. This prevents incompatible game state spaces from corrupting each other while keeping one learner implementation, one persistence format and one reset/evaluation model.

## What is deliberately NOT used for decisions
- MaleCNS
- the old Q tables from v43 and earlier
- Neon Lines recommend/rank solver
- built-in Tetris autoplay
- external policy files
- simulation benchmark results as proof of learning

The v44 server accepts only state version 44 with engine `flybrain-dqn-local/1`. Browser persistence uses a new IndexedDB namespace `flybox-v44-one-brain`. Older brain state can remain on disk for history but is not imported into FlyBrain.

## Learner
FlyBrain uses an action-conditional neural Q function with:
- 32 state inputs
- 16 action inputs
- 40 hidden units
- replay buffer (max 500 transitions per game)
- target network
- epsilon-greedy exploration
- TD bootstrap from the next observed state
- persistent weights/replay/state after restart

Dynamic-action games such as Neon Lines give FlyBrain the actual legal `from -> to` moves. The adapter no longer chooses a hidden “good move” after the central controller has made a decision.

## Reset semantics
- `С НУЛЯ -> УЧИТЬСЯ`: resets the current game's FlyBrain head/replay/evaluation and immediately enters TRAIN.
- `ОБНУЛИТЬ ВСЮ МУХУ`: resets every game's FlyBrain head/replay and frozen evaluation evidence.
- `ZERO TEST`: frozen random legal policy; does not learn.
- `LEARNED TEST`: frozen greedy FlyBrain; does not learn.
- `TRAIN`: the only mode that updates weights.

## Percentages
`ОБУЧЕНИЕ %` is training work, derived from real gradient updates. It must rise as verified transitions are learned.

`НАВЫК СЕЙЧАС` is evidence-weighted observed game performance. It may remain low while training work increases.

`LEARNED Δ` is only meaningful after comparable frozen ZERO and LEARNED evaluation.

`ДОКАЗАНО` reflects comparable evaluation volume, not confidence theater.

## Proof gates shipped with v44
- synthetic learnability: rewarded action becomes the greedy LEARNED action
- serialization/reload keeps the learned behavior
- real server stop/restart keeps the learned behavior
- clean reset removes every game head
- Neon environment contains legal rules but no recommendation solver
- Tetris has no internal autoplay
- Flight actions change observable state
- Evaluation Arena compares ZERO vs LEARNED with 50+50 real episodes and restart replication
- AGO/EIE/CapaTrail Core Agent Platform remains intact
