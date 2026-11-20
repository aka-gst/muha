from __future__ import annotations

from typing import Any

from .contract import TaskContract
from .graph import NodeSpec


def _independent_projection(value: dict[str, Any]) -> dict[str, Any]:
    allowed = {'artifact_digest', 'json', 'passed', 'evidence', 'failures', 'child_graph', 'graph_id'}
    return {k: value[k] for k in sorted(value) if k in allowed}


def compile_context(contract: TaskContract, node: NodeSpec, outputs: dict[str, dict[str, Any]], *, skills: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    requested = list(node.depends_on)
    extra = node.config.get('context_nodes', [])
    if isinstance(extra, list):
        for nid in extra:
            if isinstance(nid, str) and nid not in requested:
                requested.append(nid)
    independent = node.config.get('context_mode') == 'independent'
    upstream: dict[str, Any] = {}
    for nid in sorted(requested):
        if nid not in outputs:
            continue
        value = outputs[nid]
        upstream[nid] = _independent_projection(value) if independent and isinstance(value, dict) else value
    approved = [x for x in (skills or []) if x.get('status') == 'approved']
    requested_skill_names = node.config.get('skill_names')
    include_skills = node.kind == 'planner' or node.config.get('include_skills') is True or isinstance(requested_skill_names, list)
    selected_skills = []
    if include_skills:
        for skill in approved:
            if isinstance(requested_skill_names, list) and skill.get('name') not in requested_skill_names:
                continue
            selected_skills.append({k:skill.get(k) for k in ('name','version','instructions')})
    return {
        'contract': contract.to_dict(),
        'node': {'id': node.id, 'kind': node.kind},
        'mode': 'independent' if independent else 'default',
        'upstream': upstream,
        'skills': selected_skills,
    }
