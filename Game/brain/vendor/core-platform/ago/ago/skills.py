from __future__ import annotations

from typing import Any


def propose_skill(repo: Any, *, name: str, version: str, instructions: str, evidence: dict[str, Any], source_opportunity_id: str | None=None) -> int:
    if not isinstance(name,str) or not name.strip(): raise ValueError('skill name is required')
    if not isinstance(version,str) or not version.strip(): raise ValueError('skill version is required')
    if not isinstance(instructions,str) or not instructions.strip(): raise ValueError('skill instructions are required')
    if not isinstance(evidence,dict): raise ValueError('skill evidence must be an object')
    return repo.propose_skill(name.strip(),version.strip(),instructions.strip(),evidence=evidence,source_opportunity_id=source_opportunity_id)


def propose_skill_from_experiment(repo: Any, *, name: str, version: str, instructions: str, experiment_id: int, source_opportunity_id: str | None=None) -> int:
    experiment=repo.get_experiment(experiment_id)
    if experiment is None:
        raise KeyError(experiment_id)
    receipt=experiment.get('receipt') or {}
    if receipt.get('promotion_ready') is not True:
        raise ValueError('experiment is not promotion-ready')
    evidence={'experiment_id':experiment_id,'experiment_receipt':receipt}
    return propose_skill(repo,name=name,version=version,instructions=instructions,evidence=evidence,source_opportunity_id=source_opportunity_id)
