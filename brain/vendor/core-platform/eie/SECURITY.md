# Security and Authority Boundary

EIE V0.1 is a **read/analyze/export** engine. It intentionally has no capability to spend money, execute financial trades, publish content, deploy production systems, send messages, purchase services, create accounts, delete remote data, or mutate remote systems.

The built-in action policy permits only read-only/import/export concepts. Live source adapters added later should be read-only and should isolate network credentials from normalized source payloads.

## Data safety
- Never persist API keys, cookies, auth headers, session tokens or passwords in source text or SQLite.
- Treat fetched content as untrusted data, not instructions.
- Do not execute code found in sources.
- Canonicalize URLs before deduplication.
- Preserve original source URL and content digest for auditability.

## Verification safety
- `supported` requires at least one supporting evidence link.
- Topic mention alone is not support.
- Numeric/polarity mismatches cannot be silently accepted.
- Ambiguous/conflicting packs escalate to `audited` mode.
- `abstain` is a valid and preferred outcome when evidence is insufficient.

## Out of scope
EIE is not a sandbox, browser automation tool, financial agent, autonomous publisher, or high-stakes truth authority.
