# EIE V0.1 Handoff

## What is ready
The offline core is complete enough to serve as an evidence layer for Foundry/AGO-style systems. It has no runtime third-party dependencies and stores only normalized research state in SQLite.

## Best next extensions
1. **Read-only live adapters**: GitHub releases/repos, OpenAI/official docs, RSS/news, arXiv/Crossref/OpenAlex, X links supplied by a user or discovery service.
2. **Content-addressed source cache** with TTL and retrieval metadata.
3. **Semantic verifier backend** behind the deterministic verifier interface, with deterministic numeric/polarity guards applied before and after model output.
4. **Claim graph** for entity aliases and multi-hop provenance.
5. **Retraction/deprecation status adapters** for scientific/API sources.
6. **Scheduled discovery loop** that only creates evidence packs; it must not perform downstream irreversible actions.
7. **Foundry integration**: consume `eie.foundry-signal.v1` and compare downstream experiment win-rate against raw-source ingestion.

## Important invariant
Do not collapse discovery, verification and opportunity decision into a single model call. The separation is deliberate: source evidence, verdict, and downstream opportunity decision should remain independently inspectable.

## Release verification
Run:

```bash
PYTHONPATH=src python -m unittest discover -s tests -v
python -m compileall -q src tests scripts
PYTHONPATH=src python scripts/safety_scan.py
PYTHONPATH=src python scripts/verify_release.py
```
