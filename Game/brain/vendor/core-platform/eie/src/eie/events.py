from __future__ import annotations
from datetime import datetime
from .contracts import Claim, IntelligenceEvent, clamp01
from .normalize import stable_id


def claims_conflict(a: Claim,b: Claim) -> bool:
    if a.key!=b.key: return False
    if a.unit and b.unit and a.unit!=b.unit: return False
    if a.polarity!=b.polarity: return True
    if a.value is not None and b.value is not None:
        return abs(a.value-b.value)>1e-9
    return a.object!=b.object


def _time(c: Claim):
    for v in (c.observed_at,c.valid_from):
        if v:
            try: return datetime.fromisoformat(v.replace('Z','+00:00'))
            except ValueError: pass
    return None


def detect_events(claims: list[Claim]) -> list[IntelligenceEvent]:
    out=[]
    for i,a in enumerate(claims):
        for b in claims[i+1:]:
            if not claims_conflict(a,b): continue
            ta,tb=_time(a),_time(b)
            kind='change' if (ta and tb and ta!=tb and a.polarity==b.polarity) else 'contradiction'
            ids=tuple(sorted((a.id,b.id)))
            summary=(f'{a.subject}/{a.predicate} changed across observations' if kind=='change'
                     else f'conflicting claims for {a.subject}/{a.predicate}')
            out.append(IntelligenceEvent(stable_id('evt',kind,*ids),kind,ids,0.9,summary))
    return out


def detect_novelty_events(claims, prior_claims):
    from .novelty import claim_fingerprint
    prior={claim_fingerprint(c) for c in prior_claims}
    emitted=set(); out=[]
    for c in claims:
        fp=claim_fingerprint(c)
        if fp in prior or fp in emitted:
            continue
        emitted.add(fp)
        out.append(IntelligenceEvent(stable_id('evt','novelty',*fp),'novelty',(c.id,),1.0,f'novel claim: {c.subject}/{c.predicate}'))
    return out
