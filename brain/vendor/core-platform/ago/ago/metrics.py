from __future__ import annotations

from datetime import datetime
from typing import Any

from .contract import TaskContract
from .graph import GraphSpec
from .harness_mode import recommend_harness_mode


def _seconds(start: str | None, end: str | None) -> float | None:
    if not start or not end:
        return None
    try:
        return max(0.0, (datetime.fromisoformat(end) - datetime.fromisoformat(start)).total_seconds())
    except Exception:
        return None


def compute_run_metrics(repo: Any, run_id: str) -> dict[str, Any]:
    run = repo.get_run(run_id)
    if run is None:
        raise KeyError(run_id)
    attempts = repo.list_attempts(run_id)
    calls = repo.list_provider_calls(run_id)
    events = repo.list_events(run_id)
    artifacts = repo.list_artifacts(run_id)

    check_ids = {
        str(n.get('id')) for n in run.get('graph', {}).get('nodes', [])
        if isinstance(n, dict) and n.get('kind') == 'check' and isinstance(n.get('id'), str)
    }
    first_by_node: dict[str, dict[str, Any]] = {}
    for attempt in attempts:
        nid = str(attempt.get('node_id'))
        first_by_node.setdefault(nid, attempt)
    attempted_checks = sorted(n for n in check_ids if n in first_by_node)
    first_pass = sum(
        1 for nid in attempted_checks
        if first_by_node[nid].get('status') == 'succeeded'
        and isinstance(first_by_node[nid].get('result'), dict)
        and first_by_node[nid]['result'].get('passed') is True
    )
    checks_total = len(attempted_checks)

    approvals = sum(1 for e in events if e.get('type') == 'approval.approved')
    rejections = sum(1 for e in events if e.get('type') == 'approval.rejected')
    evidence_failures = sum(1 for e in events if e.get('type') in {'run.evidence_gate_failed','run.contract_evidence_missing'})

    graph = GraphSpec.from_dict(run.get('graph', {}))
    contract = TaskContract.from_dict(run.get('task_contract') or {'objective': run.get('goal','')})
    return {
        'run_id': run_id,
        'terminal_status': run.get('status'),
        'total_attempts': len(attempts),
        'repair_attempts': sum(1 for a in attempts if int(a.get('run_index') or 0) > 1),
        'model_calls': len(calls),
        'input_tokens': sum(int(c.get('input_tokens') or 0) for c in calls),
        'output_tokens': sum(int(c.get('output_tokens') or 0) for c in calls),
        'estimated_cost_usd': round(sum(float(c.get('estimated_cost_usd') or 0.0) for c in calls), 12),
        'provider_latency_ms': sum(int(c.get('latency_ms') or 0) for c in calls),
        'checks_total': checks_total,
        'first_pass_checks': first_pass,
        'first_pass_check_rate': (first_pass / checks_total) if checks_total else None,
        'human_approvals': approvals,
        'human_rejections': rejections,
        'artifacts_produced': len(artifacts),
        'evidence_gate_failures': evidence_failures,
        'wall_seconds': _seconds(run.get('created_at'), run.get('updated_at')),
        'harness_mode': recommend_harness_mode(graph, contract),
    }
