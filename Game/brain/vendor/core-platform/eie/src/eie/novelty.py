from __future__ import annotations
from .contracts import Claim, clamp01


def claim_fingerprint(c: Claim):
    return (c.subject,c.predicate,c.object,c.polarity,c.value,c.unit)


def novelty_score(claims: list[Claim], prior_claims: list[Claim]) -> float:
    if not claims: return 0.0
    prior_fp={claim_fingerprint(c) for c in prior_claims}
    prior_keys={c.key for c in prior_claims}
    scores=[]
    for c in claims:
        fp=claim_fingerprint(c)
        if fp in prior_fp: scores.append(0.0)
        elif c.key in prior_keys: scores.append(0.7)
        else: scores.append(1.0)
    return clamp01(sum(scores)/len(scores))
