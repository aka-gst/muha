from __future__ import annotations
from dataclasses import dataclass, field
from datetime import date
import fnmatch
import json
from pathlib import Path
from .fingerprints import finding_fingerprint
from .models import Finding


@dataclass(frozen=True)
class ScanConfig:
    ignore: tuple[str, ...] = ()
    disabled_rules: frozenset[str] = field(default_factory=frozenset)
    suppressions: tuple[dict, ...] = ()

    def ignores(self, relative_path: str) -> bool:
        path = relative_path.replace("\\", "/")
        return any(fnmatch.fnmatch(path, pattern) for pattern in self.ignore)


def load_config(path: str | Path | None) -> ScanConfig:
    if path is None:
        return ScanConfig()
    raw = json.loads(Path(path).read_text(encoding="utf-8"))
    ignore = raw.get("ignore", [])
    disabled = raw.get("disabled_rules", [])
    suppressions = raw.get("suppressions", [])
    if not isinstance(ignore, list) or not all(isinstance(x, str) and x.strip() for x in ignore):
        raise ValueError("config.ignore must be a list of non-empty glob strings")
    if not isinstance(disabled, list) or not all(isinstance(x, str) and x.strip() for x in disabled):
        raise ValueError("config.disabled_rules must be a list of rule IDs")
    if not isinstance(suppressions, list):
        raise ValueError("config.suppressions must be a list")
    normalized = []
    for idx, item in enumerate(suppressions):
        if not isinstance(item, dict):
            raise ValueError(f"suppression {idx} must be an object")
        reason = item.get("reason")
        if not isinstance(reason, str) or not reason.strip():
            raise ValueError(f"suppression {idx} requires non-empty reason")
        expires = item.get("expires")
        if expires is not None:
            try:
                date.fromisoformat(expires)
            except (TypeError, ValueError) as exc:
                raise ValueError(f"suppression {idx} expires must be YYYY-MM-DD") from exc
        if not item.get("rule_id") and not item.get("fingerprint"):
            raise ValueError(f"suppression {idx} requires rule_id or fingerprint")
        normalized.append({
            "rule_id": item.get("rule_id"),
            "path": item.get("path", "**"),
            "fingerprint": item.get("fingerprint"),
            "reason": reason.strip(),
            "expires": expires,
        })
    return ScanConfig(tuple(ignore), frozenset(disabled), tuple(normalized))


def apply_suppressions(findings: list[Finding], config: ScanConfig | dict, today: date | None = None) -> tuple[list[Finding], list[dict]]:
    today = today or date.today()
    suppressions = config.suppressions if isinstance(config, ScanConfig) else tuple(config.get("suppressions", []))
    active: list[Finding] = []
    suppressed: list[dict] = []
    for finding in findings:
        fp = finding.fingerprint or finding_fingerprint(finding)
        matched = None
        for sup in suppressions:
            expires = sup.get("expires")
            if expires and date.fromisoformat(expires) < today:
                continue
            if sup.get("fingerprint") and sup["fingerprint"] != fp:
                continue
            if sup.get("rule_id") and sup["rule_id"] != finding.rule_id:
                continue
            if not fnmatch.fnmatch(finding.path.replace("\\", "/"), sup.get("path", "**")):
                continue
            matched = sup
            break
        if matched:
            suppressed.append({"finding": finding, "fingerprint": fp, "rule_id": finding.rule_id, "path": finding.path, "reason": matched["reason"], "expires": matched.get("expires"), "source": "config"})
        else:
            active.append(finding)
    return active, suppressed
