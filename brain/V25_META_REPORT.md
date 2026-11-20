# FlyBox X v25.0 — MetaController integration report

## Added

- `core/meta-controller.js`
  - throttled meta-level evaluations;
  - server-only Jev integration through `/api/meta/decide`;
  - deterministic local fallback when no key/Gateway is available;
  - does not replace per-tick MaleCNS + Q action selection.

- `core/skills.js`
  - persistent Skill Library in the existing learner state;
  - mastery snapshots;
  - cross-mode skill evidence for:
    - navigation
    - escape_stuck
    - timing
    - prediction
    - sequence_planning
    - goal_motion

- Vercel AI Gateway / Jev
  - model: `typesafe-ai/jev`
  - key read only by local Node server from `AI_GATEWAY_API_KEY`;
  - `.env` support added for double-click macOS startup;
  - browser never receives the API key.

- Runtime inventory
  - `/api/modes` reports installed/missing game modes;
  - UI only shows modes that physically exist in the release;
  - this supplied ZIP has 9 installed modes.
  - `room` and `paint` are referenced by historical reports/UI definitions but their directories are missing from this ZIP.

## Jev decisions

Jev evaluates compact learning telemetry only and returns typed meta-decisions:

- whether the mode is mastered;
- whether strategy should change;
- next meta step:
  - continue_learning
  - change_strategy
  - increase_curriculum
  - simplify_state
  - debug_runtime
  - pause_review
- transferable skill candidate.

It does not receive screenshots, raw MaleCNS graph data, local files, secrets, or game assets.

## Compatibility

The product build is `25.0.0`, while the existing v24.3 learning storage namespace/files are intentionally retained.
This preserves existing Q-learning state instead of silently resetting learned experience.

## Validation

Passed on the supplied project:

- `npm run preflight`
- `npm test`
- `npm run test:cns`

Notable test results:

- REAL MaleCNS: 211,577 neurons / 25,568,639 edges.
- controller E2E: CNS → adapter act/evaluate → learn → browser save → server trace.
- Skill Library regression passes.
- local meta-controller endpoint regression passes.
- 120 state/log write stress test passes.
- missing `room` / `paint` are treated as optional missing modes instead of crashing startup/tests.

## Setup

Copy:

```text
.env.example -> .env
```

Then edit `.env`:

```text
AI_GATEWAY_API_KEY=your_vercel_gateway_key
```

Run `START.command`.

If the key is absent or Jev is unavailable, the panel shows `LOCAL` and FlyBox keeps learning normally.
