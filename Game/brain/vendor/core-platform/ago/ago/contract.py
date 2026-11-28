from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Iterable

VALID_CAPABILITIES = {'read_file', 'write_file', 'run_command'}
VALID_AUTHORITIES = {'advisory', 'workspace_write', 'external_action'}
VALID_HARNESS_MODES = {'auto', 'lean', 'full'}


class TaskContractError(ValueError):
    pass


def _string_tuple(value: Any, field: str) -> tuple[str, ...]:
    if value is None:
        return ()
    if not isinstance(value, list) or not all(isinstance(x, str) and x for x in value):
        raise TaskContractError(f'{field} must be a list of non-empty strings')
    return tuple(value)


@dataclass(frozen=True)
class TaskContract:
    objective: str
    non_goals: tuple[str, ...] = ()
    constraints: tuple[str, ...] = ()
    allowed_capabilities: tuple[str, ...] = ()
    required_evidence: tuple[str, ...] = ()
    authority: str = 'advisory'
    harness_mode: str = 'auto'

    @classmethod
    def from_dict(cls, raw: dict[str, Any] | None) -> 'TaskContract':
        raw = raw or {}
        if not isinstance(raw, dict):
            raise TaskContractError('task contract must be an object')
        objective = raw.get('objective', '')
        if not isinstance(objective, str) or not objective.strip():
            raise TaskContractError('objective must be a non-empty string')
        authority = raw.get('authority', 'advisory')
        if authority not in VALID_AUTHORITIES:
            raise TaskContractError(f'unsupported authority: {authority}')
        harness_mode = raw.get('harness_mode', 'auto')
        if harness_mode not in VALID_HARNESS_MODES:
            raise TaskContractError(f'unsupported harness_mode: {harness_mode}')
        caps = _string_tuple(raw.get('allowed_capabilities'), 'allowed_capabilities')
        unknown = sorted(set(caps) - VALID_CAPABILITIES)
        if unknown:
            raise TaskContractError(f'unsupported capabilities: {unknown}')
        return cls(
            objective=objective.strip(),
            non_goals=_string_tuple(raw.get('non_goals'), 'non_goals'),
            constraints=_string_tuple(raw.get('constraints'), 'constraints'),
            allowed_capabilities=caps,
            required_evidence=_string_tuple(raw.get('required_evidence'), 'required_evidence'),
            authority=authority,
            harness_mode=harness_mode,
        )

    @classmethod
    def for_goal(cls, goal: str, *, allowed_capabilities: tuple[str, ...] = ()) -> 'TaskContract':
        return cls(objective=goal, allowed_capabilities=allowed_capabilities)

    def require_capabilities(self, capabilities: Iterable[str]) -> None:
        requested = set(capabilities)
        unknown = requested - set(self.allowed_capabilities)
        if unknown:
            raise TaskContractError(f'capabilities exceed task contract: {sorted(unknown)}')

    def to_dict(self) -> dict[str, Any]:
        return {
            'objective': self.objective,
            'non_goals': list(self.non_goals),
            'constraints': list(self.constraints),
            'allowed_capabilities': list(self.allowed_capabilities),
            'required_evidence': list(self.required_evidence),
            'authority': self.authority,
            'harness_mode': self.harness_mode,
        }
