from __future__ import annotations
import hashlib
from .contracts import Claim, SourceRecord, EvidenceLink, Verdict, clamp01
from .normalize import normalize_entity
from .sources import score_source


def _same_key(a: Claim, b: Claim) -> bool:
    return a.subject==b.subject and a.predicate==b.predicate


def _value_relation(target: Claim, other: Claim) -> str:
    if not _same_key(target,other): return 'mentions'
    if target.unit and other.unit and target.unit != other.unit: return 'mentions'
    if target.polarity != other.polarity: return 'contradicts'
    if target.value is not None or other.value is not None:
        if target.value is None or other.value is None: return 'mentions'
        return 'supports' if abs(target.value-other.value) <= 1e-9 else 'contradicts'
    return 'supports' if normalize_entity(target.object)==normalize_entity(other.object) else 'contradicts'


def link_evidence(target: Claim, candidate: Claim, source: SourceRecord, *, now: str|None=None) -> EvidenceLink:
    rel=_value_relation(target,candidate)
    digest=hashlib.sha256(source.text.encode()).hexdigest()
    strength=score_source(source,now=now) * (1.0 if rel!='mentions' else 0.25)
    return EvidenceLink(target.id,source.id,rel,clamp01(strength),source.text[:500],digest)


def verdict_for_claim(target: Claim, evidence: list[EvidenceLink]) -> Verdict:
    supports=[e for e in evidence if e.relation=='supports']
    contradicts=[e for e in evidence if e.relation=='contradicts']
    sup=sum(e.strength for e in supports); con=sum(e.strength for e in contradicts)
    if supports and contradicts:
        total=max(1e-9,sup+con)
        return Verdict(target.id,'mixed',clamp01(max(sup,con)/total),('conflicting_evidence',),len(supports),len(contradicts))
    if supports:
        conf=1.0
        for e in supports: conf*=1-clamp01(e.strength)
        return Verdict(target.id,'supported',clamp01(1-conf),('matched_support',),len(supports),0)
    if contradicts:
        conf=1.0
        for e in contradicts: conf*=1-clamp01(e.strength)
        return Verdict(target.id,'contradicted',clamp01(1-conf),('matched_contradiction',),0,len(contradicts))
    return Verdict(target.id,'abstain',0.0,('insufficient_matching_evidence',),0,0)
