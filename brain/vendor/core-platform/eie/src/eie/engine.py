from __future__ import annotations
from collections import defaultdict
from .contracts import SourceRecord, Claim, EvidencePack
from .sources import dedupe_sources
from .verify import link_evidence, verdict_for_claim
from .events import detect_events, detect_novelty_events
from .novelty import novelty_score
from .harness import select_harness_mode

class EvidenceIntelligenceEngine:
    def __init__(self,store): self.store=store

    def ingest(self,sources: list[SourceRecord], claims_by_source: dict[str,list[Claim]], *, prior_claims: list[Claim]|None=None):
        sources=dedupe_sources(sources); smap={s.id:s for s in sources}
        all_claims=[]
        for s in sources:
            self.store.put_source(s)
            for c in claims_by_source.get(s.id,[]):
                self.store.put_claim(c); all_claims.append(c)
        by_key=defaultdict(list)
        for c in all_claims: by_key[c.key].append(c)
        eval_times=[s.published_at for s in sources if s.published_at]
        evaluation_time=max(eval_times) if eval_times else None
        for target in all_claims:
            links=[]
            for candidate in by_key[target.key]:
                if candidate.id==target.id: continue
                src=smap.get(candidate.source_id) or self.store.get_source(candidate.source_id)
                if not src: continue
                e=link_evidence(target,candidate,src,now=evaluation_time); self.store.put_evidence(e); links.append(e)
            v=verdict_for_claim(target,links); self.store.put_verdict(v)
        events=detect_events(all_claims) + detect_novelty_events(all_claims, prior_claims or [])
        for e in events: self.store.put_event(e)
        return {'sources':sources,'claims':all_claims,'events':events,'novelty':novelty_score(all_claims,prior_claims or [])}

    def pack(self,topic: str, claim_ids: list[str]|None=None, *, risk: float=0.2) -> EvidencePack:
        claims=[self.store.get_claim(cid) for cid in claim_ids] if claim_ids else self.store.load_claims()
        claims=[c for c in claims if c]
        if topic and topic.lower() not in {'all','*'}:
            terms=[t for t in topic.lower().split() if t]
            claims=[c for c in claims if all(t in f'{c.subject} {c.predicate} {c.object}'.lower() for t in terms)]
        verdicts=tuple(v for c in claims if (v:=self.store.get_verdict(c.id)))
        source_ids=tuple(sorted({c.source_id for c in claims}))
        publishers=[]
        for sid in source_ids:
            s=self.store.get_source(sid)
            if s: publishers.append(s.publisher or s.canonical_url)
        diversity=(len(set(publishers))/len(publishers)) if publishers else 0.0
        event_rows=self.store.rows('events')
        event_ids=[]; has_conflict=False
        claim_set={c.id for c in claims}
        for r in event_rows:
            import json
            payload=json.loads(r['payload'])
            if claim_set.intersection(payload['claim_ids']):
                event_ids.append(payload['id']); has_conflict |= payload['kind'] in {'contradiction','change'}
        ambiguity=(sum(1 for v in verdicts if v.label in {'mixed','abstain'})/len(verdicts)) if verdicts else 1.0
        mode=select_harness_mode(risk=risk,ambiguity=ambiguity,source_diversity=diversity,has_conflict=has_conflict)
        uncertainties=tuple(sorted({code for v in verdicts if v.label in {'mixed','abstain'} for code in v.reason_codes}))
        # Critical provenance invariant.
        complete=all(v.label!='supported' or v.support_count>0 for v in verdicts)
        nscore=0.0
        if claims:
            # approximate pack-level novelty from events + unique claim fingerprints already persisted
            nscore=min(1.0, 0.2*len(event_ids)+0.1*len(claims))
        return EvidencePack(topic,mode,source_ids,tuple(c.id for c in claims),verdicts,tuple(sorted(event_ids)),uncertainties,nscore,diversity,complete)


def validate_pack(pack: EvidencePack) -> tuple[str, ...]:
    errors=[]
    if any(v.label=='supported' and v.support_count<=0 for v in pack.verdicts):
        errors.append('supported_without_evidence')
    if not pack.provenance_complete:
        errors.append('provenance_incomplete')
    if pack.harness_mode not in {'light','full','audited'}:
        errors.append('invalid_harness_mode')
    return tuple(errors)
