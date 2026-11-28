# Security model — AGO V2

AGO V2 is an orchestration runtime, not a security sandbox. It uses defense-in-depth and fails closed around autonomous work.

## Hard invariants

- commands are disabled by default;
- allowed commands use argv arrays with `shell=False`, timeout, output caps, sanitized environment, and a fixed workspace;
- executable allowlisting cannot be bypassed by providing a same-named arbitrary absolute path;
- run/workspace identifiers are validated before filesystem paths are created;
- file operations and file-based checks resolve paths and reject traversal/symlink escapes outside the run workspace;
- typed node capabilities must fit under the task contract's capability ceiling;
- model/provider failures do not grant success;
- selected transitions with missing evidence fail closed;
- required task-contract evidence blocks `END_SUCCESS` until real persisted evidence exists;
- human-gate approval is accepted only while the gate is actually waiting;
- durable-memory proposals are invisible to approved-memory reads until an external human approves them;
- a model node cannot directly approve its own memory/skill proposal;
- external-action opportunities cannot be emitted as executable graphs without an explicit human gate;
- experiment-derived reusable skills require a persisted `promotion_ready` experiment receipt and still remain pending for human approval;
- loops, model usage, wall time, concurrency, and estimated cost are bounded;
- HTTP API endpoints are read-only.

## Deliberate non-capabilities

V2 does not include unrestricted shell, browser automation, arbitrary internet tooling, autonomous publishing/deployment, account creation, money movement, live trading, or remote worker execution.

If a later deployment adds any of those abilities, place them behind typed capabilities, host isolation, evidence gates, hard budgets, and human approval proportional to blast radius.

## Secrets

Do not put API keys or credentials in graphs, prompts, SQLite state, artifacts, memory proposals, experiment receipts, or source control. Use environment variables or a host secret manager.
