from __future__ import annotations
import hashlib
import re
from .models import Finding

_WS = re.compile(r"\s+")


def _normalize_evidence(text: str) -> str:
    return _WS.sub(" ", text.strip())


def finding_fingerprint(finding: Finding) -> str:
    """Stable identity that intentionally ignores line number."""
    material = "\x1f".join([
        finding.rule_id,
        finding.path.replace("\\", "/"),
        finding.capability,
        _normalize_evidence(finding.evidence),
    ])
    return hashlib.sha256(material.encode("utf-8")).hexdigest()[:32]
