# CapaTrail

**Know what your AI agent can do before you trust it.**

CapaTrail is an offline-first capability scanner and CI policy gate for AI agents, skills, MCP servers, coding-assistant extensions, and automation repositories.

It does **not** answer the misleading question “is this safe?”. It answers concrete questions:

- Can this component execute shell commands?
- Can it read SSH/cloud/Kubernetes credentials?
- Can it upload data over the network?
- Can it write/delete files or change permissions?
- Can it install packages or create persistence?
- Did an update introduce a new dangerous capability?

## Why this exists

AI agents are executable supply chain. README text and model prompts are not a security boundary. The useful unit is a **capability** backed by evidence, a policy, and a diff between versions.

## Install

```bash
python -m pip install -e .
```

Python 3.11+; the runtime has no third-party dependencies.

## Quick start

Scan a directory:

```bash
capatrail scan ./my-mcp-server
```

JSON manifest:

```bash
capatrail scan ./my-mcp-server --format json --output manifest.json
```

Enforce the default policy:

```bash
capatrail check ./my-mcp-server
```

Use your own policy:

```bash
capatrail check ./my-mcp-server --policy examples/policy.json
```

Compare two releases:

```bash
capatrail diff v1-manifest.json v2-manifest.json --fail-on-new-high
capatrail diff v1-manifest.json v2-manifest.json --fail-on-risk-increase
```

GitHub-compatible SARIF:

```bash
capatrail scan ./my-mcp-server --format sarif --output capatrail.sarif
```

`--fail-on-risk-increase` blocks both newly introduced high/critical capabilities and severity escalation of an existing capability into high/critical.

Exit codes are stable for CI: `0` pass, `1` operational error, `2` policy/risk violation.

## Local history and recurring watch

CapaTrail 1.0 can keep a local SQLite history without sending source or evidence to a service:

```bash
capatrail watch ./my-agent --db .capatrail/history.db --name my-agent --format json
capatrail watch ./my-agent --db .capatrail/history.db --name my-agent --fail-on-new-high
capatrail history --db .capatrail/history.db --name my-agent
capatrail catalog --db .capatrail/history.db > public-catalog.json
capatrail catalog --db .capatrail/history.db --format html --output public-catalog.html

# Preview retention, then apply explicitly
capatrail prune --db .capatrail/history.db --keep-latest 30
capatrail prune --db .capatrail/history.db --keep-latest 30 --apply
```

Identical manifests are deduplicated. `prune` is dry-run by default and deletes history only with explicit `--apply`. `watch` diffs against the previous scan; `catalog` exports only latest summaries and capability aggregates, not finding evidence. `--format html` creates a privacy-safe static HTML catalog suitable for a public dataset artifact. This is the local-first foundation for scheduled rescans and a future hosted history product.


## Privacy-preserving hosted monitoring

The scanner remains local-first. For recurring monitoring, CapaTrail constructs a **separate allow-listed payload** that excludes evidence, file paths, line numbers and source text:

```bash
export CAPATRAIL_API_KEY='...'
capatrail monitor-payload . --name my-agent
capatrail push . --name my-agent --endpoint https://capatrail.example.com --fail-on-risk-increase
```

A minimal receiver ships as `capatrail-hosted`. It accepts sanitized scan state, stores SQLite history, and returns meaningful diffs. See `docs/HOSTED_QUICKSTART.md` and `docs/PRIVACY_MODEL.md`.

## Capability manifest

A manifest is intentionally simple and diffable:

```json
{
  "schema_version": "1.1",
  "target": "example",
  "summary": {
    "finding_count": 3,
    "capability_count": 2,
    "max_severity": "critical",
    "risk_score": 26
  },
  "capabilities": {
    "secrets.credentials": {
      "count": 1,
      "max_severity": "critical",
      "rules": ["CT010"]
    }
  }
}
```

## Built-in high-signal rules

v1.0 ships with 26 deterministic rules covering shell execution, dynamic execution, HTTP clients, downloads/uploads, environment secrets, hard-coded credentials, SSH/cloud/browser/system files, deletion/writes, permission/ownership changes, package installation, shell/scheduled persistence, Git credentials, Docker socket, Kubernetes credentials, and private keys.

Rules are conservative by design. A finding always has a rule id, file, line, evidence, severity, and normalized capability.

## Noise control in v1.0

CapaTrail now supports repository-local `.capatrail.json` configuration, expiring suppressions with mandatory reasons, and fingerprint baselines for adopting CapaTrail without hiding newly introduced findings.

```bash
capatrail baseline ./my-agent --output .capatrail-baseline.json
capatrail check ./my-agent --baseline .capatrail-baseline.json
```

Python `exec`, `eval`, `subprocess` and `os.system` detection is AST-backed, so method calls such as `regex.exec(...)` are not treated as Python dynamic execution. SARIF includes stable `partialFingerprints` and CWE metadata so GitHub can correlate findings across line moves.

A standalone stdlib-only zipapp can be built with `python scripts/build_zipapp.py` and run as `python dist/capatrail.pyz ...`.

## Policy-as-code

```json
{
  "deny": ["secrets.credentials", "filesystem.read_sensitive", "persistence.modify"],
  "warn": ["shell.execute", "network.upload"],
  "max_severity": "critical"
}
```

`deny` is the main CI control. Warnings are recorded but do not block.

## GitHub Actions

Repository-local usage after publishing/tagging the action:

```yaml
- uses: your-org/capatrail@v1
  with:
    path: ./skills
    policy: ./capatrail-policy.json
```

For this repository, normal CI runs tests and checks the safe fixture.

## Threat model and limitations

CapaTrail is **static evidence**, not a proof of safety. It can miss:

- dynamically constructed commands or URLs;
- behavior hidden in binaries, generated files, dependencies, or remote services;
- multiline flows not represented by a high-signal line pattern;
- malicious behavior that only appears at runtime.

It can also flag legitimate administrative tools. That is why the product model is capability inventory + explicit policy, not a universal “malware score”.

Files over 1 MB, nested symbolic links, common dependency/build directories, and binary-looking files are skipped in v1.0. Skip-directory matching is relative to the selected target, so a parent directory named `build` does not suppress a legitimate scan. Obvious secret-like literals are redacted in evidence.

## Architecture

```text
source tree
   ↓
scanner + deterministic rules
   ↓
findings (evidence)
   ↓
capability manifest + risk score
   ↓
policy decision / version diff
   ↓
Markdown or JSON / CI exit code
```

There are deliberately no network calls and no LLM dependency in the core. A future optional explanation layer can sit *after* deterministic detection.

## Roadmap

1. Expand AST-aware detectors to JavaScript/TypeScript and more Python APIs.
2. Dynamic Linux sandbox with process/network/filesystem tracing.
3. Capability declarations and declared-vs-observed diff.
4. Populate the public capability catalog using the v1 registry format.
5. Add project-scoped hosted tokens, retention and alert delivery after paid-pilot validation.
6. Add dynamic sandbox/runtime enforcement only after monitoring demand is proven.

## Responsible use

Use CapaTrail only on code and systems you are authorized to inspect. It is a defensive analysis tool; it does not exploit targets.

## License

Apache-2.0. See `LICENSE`.

## Про AgentFence

Это тот же инструмент — AgentFence был застывшей копией на v0.3.0
(единственный коммит, дальше не развивался). CapaTrail (v1.0.0+) — живая
версия с реальной историей правок. AgentFence заархивирован на GitHub
21.09.2026, рабочая копия убрана в trash.
