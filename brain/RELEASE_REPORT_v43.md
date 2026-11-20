# Jev + Lava + Project Brain v43 — Core Agent Platform / Harvest

Build: `43.0.0-core-agent-platform`

## What changed

v43 is an architectural release. It harvests the strongest compatible pieces from the user's existing agent projects instead of extending the previous ad-hoc Brain internals.

- AGO is vendored and wired into task creation/status/outcome lifecycle.
- New tasks receive bounded task contracts, graph state, node attempts and event history.
- High-risk / human-review tasks stop at an AGO human gate. Lava `approved` mirrors an explicit approval into the corresponding run.
- CapaTrail scans fixed local executor source targets. A policy violation forces `safeToAutoRun=false` and human review; Jev receives capability evidence as decision context.
- EIE creates provenance-aware evidence for verified/failed outcomes. Core verified memory is created only when a verified-success has non-empty evidence, a supported EIE verdict and a valid evidence pack.
- QA Observatory schema `/2` includes the Core plane.
- Technical UI exposes Core status, CapaTrail scans and task migration without adding clutter to the default Brain screen.
- Model Broker exposes a transparent measured quality/reliability/latency score. Missing quality is never filled with a synthetic estimate.
- Runtime state/log filenames are now version-neutral, with migration from old learning state.

## Compatibility

The existing Project Brain task JSON, Jev ledger, FlyBox learner, Evaluation Arena, Lava queue, Gateway and UI remain operational. Historical tasks are imported into AGO as historical runs, but are not retroactively declared verified in EIE.

## Source harvest verification

Release smoke executes the vendored upstream suites:

- AGO: 116 passed.
- EIE: 44 passed.
- CapaTrail: 62 passed.

The release also re-runs existing FlyBox/Tetris/Flight/Neon, Jev/Lava/GitHub contracts, Gateway capability discovery, Evaluation Arena, QA Observatory and server lifecycle regression tests.

## Important boundaries

- CapaTrail output is static source evidence, not runtime reachability proof.
- Jev does not execute actions.
- Lava completion without evidence is not verified success.
- GitHub write/PR creation is not claimed unless the connected integration actually succeeds.
- No AI Router private config, `.env`, venv, `.git`, cache, runtime SQLite, session logs or user learning state is shipped in the ZIP.
