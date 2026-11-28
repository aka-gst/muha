# Agent Graph Orchestrator (AGO) V2

AGO is a local-first runtime for bounded autonomous agent workflows expressed as graphs. Its central rule is:

> **An agent claiming “done” is not evidence that the work is done.**

V2 keeps the deterministic/persistent V1 runtime and adds a stronger harness around it: explicit task contracts, least-context compilation, capability-scoped tools, governed memory, evidence-gated transitions, graph linting, adaptive harness mode, deterministic metrics, opportunity ranking, skill proposals, and experiment-based promotion.

## What V2 does

- Validates bounded JSON graphs with explicit terminal states and finite cycles.
- Persists runs, attempts, events, approvals, provider usage, artifacts, contracts, memory proposals, opportunities, skill proposals, and experiment receipts in SQLite.
- Runs independent ready nodes concurrently but commits results deterministically.
- Compiles model context from the task contract plus direct dependencies instead of dumping the whole run history into every agent.
- Supports independent verification mode that excludes upstream persuasive model prose.
- Gates file/command tools with typed capabilities and a run-level authority ceiling.
- Keeps durable memory proposals pending until an external human decision.
- Lets graph edges require machine-readable evidence such as passed checks or artifacts produced by specific nodes.
- Blocks successful terminal transitions when required contract evidence is missing.
- Lints legal-but-risky graph patterns such as self-review, excess capability, external authority without a gate, fake parallelism, and memory writes without a gate.
- Computes deterministic operational metrics: retries, first-pass checks, model calls/tokens/cost, human interventions, artifacts, evidence failures, and harness mode.
- Recommends `lean` versus `full` harness mode deterministically from task horizon/risk without weakening hard safety rules.
- Ranks opportunity candidates from structured evidence/value/cost/risk/reversibility signals.
- Generates bounded experiment-graph proposals; external-action candidates remain non-executable without a human-gated graph.
- Stores reusable skill proposals; approval is external, and experiment-derived skills require a promotion-ready experiment receipt first.
- Replays recorded runs without re-calling providers or commands and produces a semantic digest.
- Includes a deterministic fake provider, OpenAI Responses adapter, CLI, and read-only local HTTP API.

## Offline quick start

No API key or third-party package is required for the core runtime.

```bash
python -m pytest -q
python -m compileall -q ago tests scripts
python scripts/verify_demo.py
python scripts/verify_v2.py
python scripts/verify_safety.py
python -m ago validate examples/v2_harness_graph.json
python -m ago lint examples/v2_harness_graph.json
```

Run the V2 demo:

```bash
python -m ago demo-v2 --state-dir /tmp/ago-v2
python -m ago demo-v2 --state-dir /tmp/ago-v2 --approve
```

The first invocation must stop at the human gate. `--approve` is only an explicit demo helper; the scheduler itself cannot auto-approve.

## Running a graph

```bash
python -m ago run graph.json --goal "Research and verify X" --state-dir state
python -m ago status RUN_ID --state-dir state
python -m ago metrics RUN_ID --state-dir state
python -m ago events RUN_ID --state-dir state
python -m ago lint graph.json
python -m ago approve RUN_ID gate --reason "reviewed" --state-dir state
python -m ago resume RUN_ID --state-dir state
python -m ago replay RUN_ID --state-dir state
```

Global research-state surfaces:

```bash
python -m ago opportunities --state-dir state
python -m ago skills --state-dir state
python -m ago experiments --state-dir state
```

## Real OpenAI provider

```bash
export OPENAI_API_KEY=...
python scripts/smoke_openai.py
```

Estimated USD accounting is optional and configured explicitly rather than invented:

```bash
export AGO_INPUT_USD_PER_MILLION=...
export AGO_OUTPUT_USD_PER_MILLION=...
```

## Read-only API

```bash
python -m ago serve --state-dir state --host 127.0.0.1 --port 8765
```

Key endpoints:

- `/health`
- `/runs`
- `/runs/{id}`
- `/runs/{id}/events`
- `/runs/{id}/artifacts`
- `/runs/{id}/lint`
- `/runs/{id}/metrics`
- `/runs/{id}/memory`
- `/opportunities`
- `/skills`
- `/experiments`

Mutation HTTP methods return `405`.

## Safety boundary

AGO is an orchestrator, **not a security sandbox**. V2 deliberately does not provide unrestricted shell, browser automation, production deployment, autonomous financial actions, or remote-worker infrastructure. Strong process/filesystem/network isolation must be supplied by the host when running untrusted code.

See `SECURITY.md`, `docs/HANDOFF.md`, `docs/RESEARCH_AFTER_ASTRA.md`, and the V2 design/plan under `docs/superpowers/`.
