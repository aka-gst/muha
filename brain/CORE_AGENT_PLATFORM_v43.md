# v43 Core Agent Platform

## Purpose

v43 replaces the growing collection of ad-hoc Brain bookkeeping with a bounded, evidence-first core assembled from the user's existing tested projects. The UI and existing FlyBox/Jev/Gateway/Lava adapters remain compatible, but new task truth is written through three explicit engines:

1. **AGO (Agent Graph Orchestrator)** — task contracts, bounded graph, node attempts, approvals, events, replay-ready SQLite state, memory proposals.
2. **CapaTrail** — static observed-capability inventory and policy gate for fixed, local executor code paths.
3. **EIE (Evidence Intelligence Engine)** — sources, atomic claims, evidence links, verdicts and evidence packs before durable verified memory.

The core rule is unchanged: Jev decides; an executor acts; a verifier checks; Brain remembers only evidence-backed results.

## Runtime flow

```text
Inbox / project task
  -> Jev or deterministic fallback decision
  -> CapaTrail capability observation + policy review
  -> AGO run + task contract
  -> optional human approval gate
  -> executor: Coding / Lava / FlyBox / Gateway / human
  -> real result evidence
  -> AGO verify node
  -> EIE evidence pack + verdict
  -> AGO memory gate
  -> verified memory
```

A new task materializes actual AGO node attempts for `route` and `capability_gate`. Tasks requiring human review stop at `human_gate`. Lava approval is mirrored into that gate. A verified outcome materializes `execute`, `verify`, `memory_gate`, and `memory`; missing result evidence leaves the run in `verification_failed` and does not create approved core memory.

## Truth boundaries

- CapaTrail is **static observed capability evidence**, not proof that an integration is reachable at runtime.
- `completed` is not `verified`.
- A manually closed unverified task is not written to Core verified memory.
- Historical tasks are imported as historical AGO runs only; migration does not manufacture EIE evidence or verified memory for old records.
- Existing `knowledge-vault.mjs` remains a compatibility ledger. The v43 Core truth path is AGO + EIE.
- Local Agent Gateway remains the only model-plane. `aka-ai-mesh` and `ai-router` are not introduced as competing routers/control planes.

## Model Broker harvest

The existing Gateway Model Broker now exposes a transparent routing score inspired by the tested MeshBench implementation:

- measured exact benchmark quality: up to 70 points;
- measured reliability: up to 25 points;
- latency penalty: bounded;
- unmeasured quality remains `null` and receives **zero quality points**.

This is intentionally not a synthetic quality estimate. A successful API response is not treated as answer correctness.

## Stable runtime filenames

v43 stops embedding release numbers in mutable runtime filenames:

- `data/learning.json`
- `data/skill-evaluation.ndjson`
- `logs/flybox-session.ndjson`
- `data/runtime.json`

If `learning.json` does not exist, the server migrates from `learning-v40.json` and then `learning-v24.3.json` if available. This preserves user learning state while avoiding future mixed-version diagnostics.

## Core APIs

- `GET /api/core/status` — AGO/EIE state and verified memory counters.
- `GET /api/core/run?taskId=<id>` — graph, attempts, events, artifacts and memory for one task.
- `GET /api/core/capabilities?target=brain|lava|coding_agent|flybox|gateway` — fixed local CapaTrail scan.
- `POST /api/core/migrate` — idempotent historical task import into AGO runs.

Technical UI for these APIs is deliberately hidden behind the advanced/technical section; the main Brain surface stays NOW / NEXT / SKILLS.
