from __future__ import annotations
import json
from datetime import date, timedelta
from pathlib import Path
from .fingerprints import finding_fingerprint
from .models import Finding

BASELINE_VERSION = 1


def build_baseline(findings: list[Finding], *, expires_days: int = 90, reason: str = "existing accepted finding") -> dict:
    if expires_days <= 0:
        raise ValueError("expires_days must be positive")
    if not reason.strip():
        raise ValueError("baseline reason must be non-empty")
    expires = (date.today() + timedelta(days=expires_days)).isoformat()
    entries = [
        {"fingerprint": f.fingerprint or finding_fingerprint(f), "expires": expires, "reason": reason.strip()}
        for f in sorted(findings, key=lambda x: (x.path, x.line, x.rule_id))
    ]
    return {"version": BASELINE_VERSION, "entries": entries, "fingerprints": [entry["fingerprint"] for entry in entries]}


def make_baseline(findings: list[Finding]) -> dict:
    data = build_baseline(findings)
    data["fingerprints"] = [entry["fingerprint"] for entry in data["entries"]]
    return data


def load_baseline(path: str | Path) -> dict:
    raw = json.loads(Path(path).read_text(encoding="utf-8"))
    # Accept early v0.3 fingerprint-only draft for compatibility.
    if "fingerprints" in raw:
        fps = raw.get("fingerprints")
        if not isinstance(fps, list) or not all(isinstance(x, str) and x for x in fps):
            raise ValueError("baseline.fingerprints must be a list of strings")
        return {"version": 1, "entries": [{"fingerprint": fp, "expires": None, "reason": "legacy baseline"} for fp in fps]}
    entries = raw.get("entries")
    if raw.get("version") != 1 or not isinstance(entries, list):
        raise ValueError("baseline must have version=1 and entries")
    for idx, entry in enumerate(entries):
        if not isinstance(entry, dict) or not isinstance(entry.get("fingerprint"), str) or not entry["fingerprint"]:
            raise ValueError(f"baseline entry {idx} requires fingerprint")
        if not isinstance(entry.get("reason"), str) or not entry["reason"].strip():
            raise ValueError(f"baseline entry {idx} requires reason")
        expires = entry.get("expires")
        if expires is not None:
            try:
                date.fromisoformat(expires)
            except (TypeError, ValueError) as exc:
                raise ValueError(f"baseline entry {idx} expires must be YYYY-MM-DD") from exc
    return raw


def apply_baseline(findings: list[Finding], baseline: dict | set[str], today: date | None = None) -> tuple[list[Finding], list[dict]]:
    today = today or date.today()
    if isinstance(baseline, set):
        entries = [{"fingerprint": fp, "expires": None, "reason": "legacy baseline"} for fp in baseline]
    else:
        entries = baseline.get("entries", [])
    accepted = {}
    for entry in entries:
        expires = entry.get("expires")
        if expires and date.fromisoformat(expires) < today:
            continue
        accepted[entry["fingerprint"]] = entry
    kept: list[Finding] = []
    suppressed: list[dict] = []
    for finding in findings:
        fp = finding.fingerprint or finding_fingerprint(finding)
        entry = accepted.get(fp)
        if entry:
            suppressed.append({"finding": finding, "fingerprint": fp, "rule_id": finding.rule_id, "path": finding.path, "reason": entry["reason"], "expires": entry.get("expires"), "source": "baseline"})
        else:
            kept.append(finding)
    return kept, suppressed
