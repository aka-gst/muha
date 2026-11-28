from __future__ import annotations
from datetime import datetime, timezone
from .contracts import SourceRecord, clamp01
from .normalize import canonicalize_url, normalize_text, text_fingerprint


def _parse_iso(value: str | None):
    if not value:
        return None
    try:
        dt=datetime.fromisoformat(value.replace('Z','+00:00'))
        if dt.tzinfo is None: dt=dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except ValueError:
        return None


def freshness_score(published_at: str | None, *, now: str | None = None, half_life_days: float = 90.0) -> float:
    dt=_parse_iso(published_at)
    if dt is None:
        return 0.4
    ref=_parse_iso(now) if now else datetime.now(timezone.utc)
    age=max(0.0,(ref-dt).total_seconds()/86400.0)
    return clamp01(2 ** (-age/max(1.0,half_life_days)))


def score_source(source: SourceRecord, *, now: str | None = None) -> float:
    fresh=freshness_score(source.published_at, now=now)
    return clamp01(
        0.32*clamp01(source.authority)+
        0.24*clamp01(source.primary)+
        0.18*clamp01(source.independence)+
        0.14*clamp01(source.completeness)+
        0.12*fresh
    )


def dedupe_sources(sources: list[SourceRecord]) -> list[SourceRecord]:
    seen_url=set(); seen_text=set(); out=[]
    for s in sources:
        cu=canonicalize_url(s.canonical_url or s.url)
        fp=text_fingerprint(s.text)
        if cu and cu in seen_url: continue
        if fp in seen_text: continue
        seen_url.add(cu); seen_text.add(fp); out.append(s)
    return out
