# Evidence Intelligence Engine (EIE) V0.1

EIE is a provenance-first research/intelligence runtime for agent systems. It converts noisy source material into **atomic claims, evidence links, verdicts, contradictions/change events, novelty signals, and machine-readable evidence packs**.

It is designed to sit in front of systems such as Autonomous Opportunity & Skill Foundry: EIE answers **“what changed, what is actually supported, and how certain are we?”**; Foundry decides **“is this worth an experiment?”**.

## Why this exists

Raw feeds are bad inputs for autonomous agents. A viral post, GitHub README, official release note and research paper are not equally authoritative; three reposts are not three independent confirmations; and a new value may be a contradiction or a legitimate later update. EIE makes these distinctions explicit and replayable.

## Pipeline

```text
DISCOVER / IMPORT
      ↓
NORMALIZE + DEDUP
      ↓
ATOMIC CLAIMS
      ↓
SOURCE SCORE
      ↓
VERIFY / CONTRADICT / ABSTAIN
      ↓
CONTRADICTION + CHANGE + NOVELTY
      ↓
ADAPTIVE REVIEW MODE
      ↓
EVIDENCE PACK
      ↓
FOUNDRY SIGNAL / OTHER CONSUMER
```

## V0.1 capabilities

- canonical URL normalization and tracking-parameter removal;
- deterministic source deduplication;
- explicit source authority / primary / independence / completeness scoring;
- structured atomic claim representation;
- precision-first deterministic verification;
- polarity, number and unit guards against false support;
- `supported`, `contradicted`, `mixed`, `abstain` verdicts;
- contradiction and temporal-change events with both sides' provenance;
- novelty events and novelty scoring;
- adaptive `light / full / audited` verification mode;
- SQLite durable state;
- deterministic semantic replay digest;
- evidence-pack validation;
- machine-readable `eie.foundry-signal.v1` export;
- deny-by-default external-action policy;
- fully offline deterministic demo.

## Quick start

```bash
PYTHONPATH=src python -m eie demo --db /tmp/eie-demo.db --corpus examples/demo_corpus.json
PYTHONPATH=src python -m eie pack --db /tmp/eie-demo.db --topic "agents sdk" --risk 0.5
PYTHONPATH=src python -m eie foundry-signal --db /tmp/eie-demo.db --topic "agents sdk" --risk 0.5
PYTHONPATH=src python -m eie digest --db /tmp/eie-demo.db
```

## Verification philosophy

EIE is deliberately conservative. A source that merely mentions a topic is not evidence. If subject/predicate align but units differ, V0.1 abstains. If numeric values disagree with aligned units, it records contradiction/change. If evidence conflicts, the verdict is `mixed` and the pack is escalated to `audited` mode.

The deterministic verifier is a **high-precision foundation, not a universal truth engine**. Future semantic/NLI or model verifiers must implement the same interface and must not weaken provenance or abstention behavior.

## Relationship to money-making projects

EIE does not trade, buy, sell, deploy, publish, contact users, create accounts, or spend money. Its economic value is upstream: find stronger signals sooner, reject weak claims earlier, and give opportunity systems evidence they can score. Any real-world business experiment belongs in a separately governed system with explicit approval.

## Tests

```bash
PYTHONPATH=src python -m unittest discover -s tests -v
python -m compileall -q src tests scripts
PYTHONPATH=src python scripts/safety_scan.py
```

See `HANDOFF.md` for extension points and `docs/RESEARCH_NOTES.md` for the design inputs.
