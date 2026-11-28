from __future__ import annotations
import hashlib
import re
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode

_TRACKING_PREFIXES = ('utm_',)
_TRACKING_KEYS = {'fbclid','gclid','ref','source','s'}
_WS = re.compile(r'\s+')
_PUNCT = re.compile(r'[^a-z0-9%+./:_-]+')


def normalize_text(text: str) -> str:
    return _WS.sub(' ', (text or '').strip()).lower()


def normalize_entity(text: str) -> str:
    x = normalize_text(text)
    x = _PUNCT.sub(' ', x)
    return _WS.sub(' ', x).strip()


def canonicalize_url(url: str) -> str:
    if not url:
        return ''
    parts = urlsplit(url.strip())
    scheme = (parts.scheme or 'https').lower()
    host = parts.netloc.lower()
    if host.startswith('www.'):
        host = host[4:]
    path = parts.path or '/'
    if path != '/' and path.endswith('/'):
        path = path[:-1]
    kept=[]
    for k,v in parse_qsl(parts.query, keep_blank_values=True):
        lk=k.lower()
        if lk in _TRACKING_KEYS or any(lk.startswith(p) for p in _TRACKING_PREFIXES):
            continue
        kept.append((k,v))
    query=urlencode(sorted(kept))
    return urlunsplit((scheme,host,path,query,''))


def stable_id(prefix: str, *parts: object, length: int = 20) -> str:
    raw='\x1f'.join(normalize_text(str(p)) for p in parts).encode('utf-8')
    return f'{prefix}_{hashlib.sha256(raw).hexdigest()[:length]}'


def text_fingerprint(text: str) -> str:
    return hashlib.sha256(normalize_text(text).encode()).hexdigest()
