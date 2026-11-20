# v43 Harvest Map

## Integrated into the runtime

### Agent Graph Orchestrator (AGO)
Source: user-provided `Архив.zip`, `Agent Graph Orchestrator/agent-graph-orchestrator-v2-final`.

Used for: SQLite runs/events, task contracts, graph specification/lint, node attempts, human approval records, replay-ready event history, and evidence-gated memory proposals.

Upstream suite in the v43 release smoke: **116 passed**.

### Evidence Intelligence Engine (EIE)
Source: user-provided `Архив.zip`, `Evidence Intelligence Engine/evidence-intelligence-engine-v0.1-final`.

Used for: execution/verification sources, claims, evidence links, verdicts, evidence packs and provenance gate before Core verified memory.

Upstream suite in the v43 release smoke: **44 passed**.

### CapaTrail
Source: user-provided `Архив.zip`, `capatrail`.

Used for: fixed local source scans, observed capability manifest, risk summary and policy review before automatic execution. CapaTrail is the maintained scanner line shipped in v43; the older AgentFence copy is not duplicated.

Upstream suite in the v43 release smoke: **62 passed**.

## Evaluated as donors, deliberately not merged as another control plane

### aka-ai-mesh
Its modules and tests were inspected in the build session; MeshBench's transparent quality/reliability/latency scoring was harvested conceptually into the existing Gateway Model Broker. MeshCore/BrainMesh are not started or shipped as a second router/Brain because v43 has one decision plane and one model plane.

### ai-router
The archive contains a separate provider-router application together with runtime/config/venv material. It is not copied into the release. Project Brain already has Jev as decision plane and Local Agent Gateway as the model broker; adding another live router would duplicate ownership. Useful fallback/handoff concepts can be harvested later behind the Gateway contract rather than by introducing a second routing service.

### AgentFence
Not shipped separately. Its capability-scanner role overlaps the maintained CapaTrail line; duplicating both would create inconsistent policy truth.

## Preserved components

- Jev provider + deterministic fallback: decision plane.
- Local Agent Gateway: model plane.
- Lava bridge: external action executor with approval/verification lifecycle.
- GitHub evidence verifier: read-only evidence path where write permission is unavailable.
- FlyBox/Evaluation Arena: game executor/evaluation environment.
- Legacy Knowledge Vault / Skill Registry / Workflow Lab: compatibility surfaces while data migrates to the v43 core contracts.

## Non-goal

Harvest does not mean merging every existing project. A module is promoted into the Core only when it has a unique responsibility, reproducible tests, a clear boundary, and does not introduce a competing source of truth.
