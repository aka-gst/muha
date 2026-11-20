from __future__ import annotations
from dataclasses import asdict
from .contracts import EvidencePack, clamp01


def pack_quality(pack: EvidencePack) -> float:
    if not pack.verdicts or not pack.provenance_complete:
        return 0.0
    resolved=[v for v in pack.verdicts if v.label in {'supported','contradicted'}]
    mean_conf=sum(v.confidence for v in resolved)/len(resolved) if resolved else 0.0
    uncertainty_penalty=min(0.6,0.12*len(pack.uncertainties))
    return clamp01(0.38*mean_conf + 0.24*pack.source_diversity + 0.23*pack.novelty_score + 0.15*(1-uncertainty_penalty))


def to_foundry_signal(pack: EvidencePack, *, category: str='research') -> dict:
    quality=pack_quality(pack)
    return {
        'schema':'eie.foundry-signal.v1',
        'topic':pack.topic,
        'category':category,
        'signal_quality':quality,
        'requires_review': pack.harness_mode=='audited' or bool(pack.uncertainties),
        'novelty':pack.novelty_score,
        'source_diversity':pack.source_diversity,
        'claim_ids':list(pack.claim_ids),
        'event_ids':list(pack.event_ids),
        'uncertainties':list(pack.uncertainties),
        'evidence_pack':pack.to_dict(),
    }
