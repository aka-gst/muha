from __future__ import annotations
from dataclasses import dataclass
import json
from pathlib import Path
from typing import Protocol
from .contracts import SourceRecord, Claim
from .claims import extract_structured_claims
from .normalize import canonicalize_url, stable_id

class SourceAdapter(Protocol):
    def collect(self) -> tuple[list[SourceRecord],dict[str,list[Claim]]]: ...

@dataclass
class JsonCorpusAdapter:
    path: str
    def collect(self):
        data=json.loads(Path(self.path).read_text(encoding='utf-8'))
        if not isinstance(data,dict) or not isinstance(data.get('sources'),list):
            raise ValueError('corpus must contain sources array')
        sources=[]; claims={}
        for row in data['sources']:
            for key in ('url','title'):
                if not row.get(key): raise ValueError(f'source missing {key}')
            sid=row.get('id') or stable_id('src',canonicalize_url(row['url']),row['title'])
            s=SourceRecord(
                id=sid,url=row['url'],canonical_url=canonicalize_url(row['url']),kind=row.get('kind','web'),
                publisher=row.get('publisher',''),title=row['title'],text=row.get('text',''),published_at=row.get('published_at'),
                authority=float(row.get('authority',.5)),primary=float(row.get('primary',0)),independence=float(row.get('independence',.5)),
                completeness=float(row.get('completeness',.5)))
            sources.append(s); claims[sid]=extract_structured_claims(s,row.get('claims',[]))
        return sources,claims
