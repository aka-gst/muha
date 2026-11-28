from __future__ import annotations
import json
from pathlib import Path
from .models import SEVERITY_ORDER

DEFAULT_POLICY = {
    "deny": ["secrets.credentials", "filesystem.read_sensitive", "persistence.modify", "deserialization.unsafe"],
    "warn": ["shell.execute", "filesystem.delete", "permissions.change", "packages.install", "network.upload"],
    "max_severity": "critical",
}


def load_policy(path: str | Path | None) -> dict:
    if path is None:
        return DEFAULT_POLICY.copy()
    raw = json.loads(Path(path).read_text(encoding="utf-8"))
    return {
        "deny": list(raw.get("deny", [])),
        "warn": list(raw.get("warn", [])),
        "max_severity": raw.get("max_severity", "critical"),
    }


def evaluate_policy(manifest: dict, policy: dict) -> dict:
    violations = []
    warnings = []
    deny = set(policy.get("deny", []))
    warn = set(policy.get("warn", []))
    max_allowed = policy.get("max_severity", "critical")
    for capability, meta in manifest.get("capabilities", {}).items():
        if capability in deny:
            violations.append({"type": "denied_capability", "capability": capability, "severity": meta["max_severity"]})
        elif capability in warn:
            warnings.append({"type": "warn_capability", "capability": capability, "severity": meta["max_severity"]})
        if SEVERITY_ORDER[meta["max_severity"]] > SEVERITY_ORDER[max_allowed]:
            violations.append({"type": "severity_exceeded", "capability": capability, "severity": meta["max_severity"], "allowed": max_allowed})
    return {"passed": not violations, "violations": violations, "warnings": warnings}
