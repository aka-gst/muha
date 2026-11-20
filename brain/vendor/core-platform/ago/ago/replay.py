from __future__ import annotations

import hashlib
import json
from typing import Any

from .repository import Repository


def replay_run(repo: Repository, run_id: str) -> dict[str, Any]:
    run = repo.get_run(run_id)
    if run is None:
        raise KeyError(run_id)
    outputs = {}
    counts = {}
    for a in repo.list_attempts(run_id):
        counts[a['node_id']] = max(counts.get(a['node_id'], 0), a['run_index'])
        if a['result'] is not None:
            outputs[a['node_id']] = a['result']
    return {
        'run_id': run_id,
        'graph': run['graph'],
        'status': run['status'],
        'goal': run['goal'],
        'outputs': outputs,
        'run_counts': counts,
        'events': repo.list_events(run_id),
        'artifacts': repo.list_artifacts(run_id),
    }


def run_digest(repo: Repository, run_id: str) -> str:
    data = replay_run(repo, run_id)
    semantic = {
        'graph': data['graph'],
        'status': data['status'],
        'goal': data['goal'],
        'outputs': data['outputs'],
        'run_counts': data['run_counts'],
        'events': [{'seq': e['seq'], 'type': e['type'], 'payload': e['payload']} for e in data['events']],
        'artifact_digests': sorted(a['digest'] for a in data['artifacts']),
    }
    raw = json.dumps(semantic, sort_keys=True, separators=(',', ':'), ensure_ascii=False).encode()
    return hashlib.sha256(raw).hexdigest()
