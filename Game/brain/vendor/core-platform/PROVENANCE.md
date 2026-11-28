# Core Platform Harvest provenance

This private bundle vendors runtime code from the user's existing projects:
- Agent Graph Orchestrator v2 (AGO): task contracts, runs/events, replay, capability gates, evidence-aware graph primitives.
- Evidence Intelligence Engine v0.1 (EIE): sources/claims/evidence/verdicts/evidence packs.
- CapaTrail 1.0.0: deterministic capability scanning and policy gates.

They are kept as separate namespaces and accessed through `scripts/core_platform.py`; Project Brain does not silently merge their data models.
AgentFence is intentionally not vendored because CapaTrail is the maintained line in the supplied project archive.
