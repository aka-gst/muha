from __future__ import annotations
from dataclasses import dataclass, field, asdict
from typing import Literal

VerdictLabel = Literal['supported','contradicted','mixed','abstain']
EvidenceRelation = Literal['supports','contradicts','mentions']
EventKind = Literal['contradiction','change','novelty']
HarnessMode = Literal['light','full','audited']

@dataclass(frozen=True)
class SourceRecord:
    id: str
    url: str
    canonical_url: str
    kind: str
    publisher: str
    title: str
    text: str
    published_at: str | None = None
    authority: float = 0.5
    primary: float = 0.0
    independence: float = 0.5
    completeness: float = 0.5

@dataclass(frozen=True)
class Claim:
    id: str
    source_id: str
    subject: str
    predicate: str
    object: str
    polarity: int = 1
    value: float | None = None
    unit: str | None = None
    valid_from: str | None = None
    valid_to: str | None = None
    observed_at: str | None = None

    @property
    def key(self) -> tuple[str, str]:
        return (self.subject, self.predicate)

@dataclass(frozen=True)
class EvidenceLink:
    claim_id: str
    source_id: str
    relation: EvidenceRelation
    strength: float
    excerpt: str
    excerpt_digest: str

@dataclass(frozen=True)
class Verdict:
    claim_id: str
    label: VerdictLabel
    confidence: float
    reason_codes: tuple[str, ...] = ()
    support_count: int = 0
    contradiction_count: int = 0

@dataclass(frozen=True)
class IntelligenceEvent:
    id: str
    kind: EventKind
    claim_ids: tuple[str, ...]
    confidence: float
    summary: str

@dataclass(frozen=True)
class EvidencePack:
    topic: str
    harness_mode: HarnessMode
    source_ids: tuple[str, ...]
    claim_ids: tuple[str, ...]
    verdicts: tuple[Verdict, ...]
    event_ids: tuple[str, ...]
    uncertainties: tuple[str, ...]
    novelty_score: float
    source_diversity: float
    provenance_complete: bool

    def to_dict(self) -> dict:
        return asdict(self)


def clamp01(value: float) -> float:
    return max(0.0, min(1.0, float(value)))
