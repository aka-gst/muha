# v42 · Learning Repair

Purpose: repair the difference between intent, actual game state and live learning progress.

## Shipped repairs
- Owned Tetris environment replaces legacy Brain/Tetris at install: no internal autoplay, 5 real actions, real score/lines and board reward.
- Owned Flight environment replaces legacy Surf at install: real arrow controls, gate/crash reward and observable state.
- `С НУЛЯ → УЧИТЬСЯ` clears learner + adapter learning, invalidates learned evaluation and returns policy to TRAIN.
- ZERO/BASE/LEARNED test modes are explicitly frozen and labelled `НЕ УЧИТСЯ`.
- Live `ОПЫТ` is derived from confirmed outcomes and updates directly from controller state; the skill bar is no longer hard-coded to 0%.
- Neon TRAIN uses an online TD move learner. Rule solver remains BASE-only. Weak potential-based shaping is computed from observed board structure; reset starts model weights at zero.
- ClassiCube fallback emits legacy keyCode/which-compatible keyboard input; outcome is forced to INPUT NO-OP unless observable game state changes.
- Status line now reports the checked outcome after an action, not only the intended action label.
- Racing remains removed from the primary UI.

## Limits
- Minecraft/ClassiCube remains a legacy heavy game supplied by the existing installation. v42 improves input delivery and truth verification but cannot guarantee movement on a Mac until that actual legacy build is run.
- Rhythm/Doom and other heavy games remain sourced from the existing full installation.
- Frozen BASE/LEARNED comparison still needs real evaluation episodes before LEARNED Δ is evidence-backed.
