from __future__ import annotations

from typing import Any

SUPPORTED_REQUIREMENTS = {'check_passed', 'artifact_from', 'node_succeeded'}


class EvidenceRequirementError(ValueError):
    pass


def parse_transition(value: Any) -> tuple[str, tuple[dict[str, Any], ...]]:
    if isinstance(value, str):
        return value, ()
    if not isinstance(value, dict):
        raise EvidenceRequirementError('transition must be a target string or object')
    target = value.get('target')
    if not isinstance(target, str) or not target:
        raise EvidenceRequirementError('transition.target must be a non-empty string')
    raw_requires = value.get('requires', [])
    if not isinstance(raw_requires, list):
        raise EvidenceRequirementError('transition.requires must be a list')
    requires: list[dict[str, Any]] = []
    for raw in raw_requires:
        if not isinstance(raw, dict):
            raise EvidenceRequirementError('evidence requirement must be an object')
        kind = raw.get('type')
        node = raw.get('node')
        if kind not in SUPPORTED_REQUIREMENTS:
            raise EvidenceRequirementError(f'unsupported evidence requirement: {kind}')
        if not isinstance(node, str) or not node:
            raise EvidenceRequirementError('evidence requirement.node must be a non-empty string')
        requires.append({'type': kind, 'node': node})
    return target, tuple(requires)


def transition_target(value: Any) -> str:
    return parse_transition(value)[0]


def transition_requirements(value: Any) -> tuple[dict[str, Any], ...]:
    return parse_transition(value)[1]


def requirement_satisfied(repo: Any, run_id: str, requirement: dict[str, Any]) -> bool:
    kind = requirement.get('type')
    node = requirement.get('node')
    if kind == 'artifact_from':
        return any(a.get('producer_node') == node for a in repo.list_artifacts(run_id))
    attempts = [a for a in repo.list_attempts(run_id) if a.get('node_id') == node]
    if not attempts:
        return False
    latest = attempts[-1]
    if kind == 'node_succeeded':
        return latest.get('status') == 'succeeded'
    if kind == 'check_passed':
        result = latest.get('result') or {}
        return latest.get('status') == 'succeeded' and result.get('passed') is True
    return False


def unsatisfied_requirements(repo: Any, run_id: str, requirements: tuple[dict[str, Any], ...] | list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [dict(r) for r in requirements if not requirement_satisfied(repo, run_id, r)]


def contract_missing_evidence(repo: Any, run_id: str, names: tuple[str, ...] | list[str]) -> list[str]:
    artifacts = {str(a.get('logical_name')) for a in repo.list_artifacts(run_id)}
    passed_checks = set()
    for a in repo.list_attempts(run_id):
        if a.get('status') == 'succeeded' and isinstance(a.get('result'), dict) and a['result'].get('passed') is True:
            passed_checks.add(str(a.get('node_id')))
    available = artifacts | passed_checks
    return [name for name in names if name not in available]
