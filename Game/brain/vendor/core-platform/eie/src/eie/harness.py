from __future__ import annotations
from .contracts import HarnessMode


def select_harness_mode(*, risk: float, ambiguity: float, source_diversity: float, has_conflict: bool) -> HarnessMode:
    if risk>=0.7 or ambiguity>=0.55 or has_conflict:
        return 'audited'
    if risk>=0.3 or source_diversity<0.5:
        return 'full'
    return 'light'
