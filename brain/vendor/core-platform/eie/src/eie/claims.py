from __future__ import annotations
import re
from .contracts import Claim, SourceRecord
from .normalize import normalize_entity, stable_id

_NUM_RE=re.compile(r'(?P<value>-?\d+(?:\.\d+)?)\s*(?P<unit>%|percent|ms|s|sec|seconds?|usd|\$|x|times)?', re.I)


def make_claim(source_id: str, subject: str, predicate: str, obj: str, *, polarity: int=1,
               value: float|None=None, unit: str|None=None, valid_from: str|None=None,
               valid_to: str|None=None, observed_at: str|None=None) -> Claim:
    ns=normalize_entity(subject); np=normalize_entity(predicate); no=normalize_entity(obj)
    u=normalize_entity(unit or '') or None
    cid=stable_id('clm', source_id, ns, np, no, polarity, value, u, valid_from, valid_to, observed_at)
    return Claim(cid,source_id,ns,np,no,1 if polarity>=0 else -1,value,u,valid_from,valid_to,observed_at)


def extract_structured_claims(source: SourceRecord, rows: list[dict]) -> list[Claim]:
    out=[]
    for r in rows:
        out.append(make_claim(
            source.id, r['subject'], r['predicate'], str(r.get('object','')),
            polarity=int(r.get('polarity',1)),
            value=float(r['value']) if r.get('value') is not None else None,
            unit=r.get('unit'), valid_from=r.get('valid_from'), valid_to=r.get('valid_to'),
            observed_at=r.get('observed_at') or source.published_at,
        ))
    return out


def conservative_sentence_claims(source: SourceRecord) -> list[Claim]:
    # Intentionally narrow fallback: "Subject | predicate | object" per line.
    out=[]
    for line in source.text.splitlines():
        parts=[p.strip() for p in line.split('|')]
        if len(parts)!=3 or not all(parts):
            continue
        obj=parts[2]
        m=_NUM_RE.fullmatch(obj.strip())
        value=float(m.group('value')) if m else None
        unit=(m.group('unit') or '').lower() if m and m.group('unit') else None
        out.append(make_claim(source.id,parts[0],parts[1],obj,value=value,unit=unit,observed_at=source.published_at))
    return out
