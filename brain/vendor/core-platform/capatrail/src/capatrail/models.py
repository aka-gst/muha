from __future__ import annotations
from dataclasses import dataclass, asdict

SEVERITY_ORDER = {"info": 0, "low": 1, "medium": 2, "high": 3, "critical": 4}
SEVERITY_WEIGHT = {"info": 0, "low": 1, "medium": 3, "high": 7, "critical": 10}


@dataclass(frozen=True)
class Rule:
    id: str
    title: str
    severity: str
    capability: str
    pattern: str
    description: str
    cwe: str = "CWE-693"
    help_uri: str = "https://cwe.mitre.org/data/definitions/693.html"


@dataclass(frozen=True)
class Finding:
    rule_id: str
    title: str
    severity: str
    capability: str
    path: str
    line: int
    evidence: str
    description: str
    cwe: str | None = None
    fingerprint: str = ""

    def to_dict(self) -> dict:
        return asdict(self)
