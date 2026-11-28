from __future__ import annotations
from collections import defaultdict
from .models import Finding, SEVERITY_ORDER, SEVERITY_WEIGHT

SCHEMA_VERSION = "1.1"


def build_manifest(target: str, findings: list[Finding], *, suppressed: list[dict] | None = None) -> dict:
    ordered = sorted(findings, key=lambda f: (f.path, f.line, f.rule_id, f.capability))
    suppressed = suppressed or []
    normalized_suppressed = []
    for item in suppressed:
        clean = dict(item)
        finding = clean.pop("finding", None)
        if finding is not None and "fingerprint" not in clean:
            clean["fingerprint"] = finding.fingerprint
        normalized_suppressed.append(clean)
    groups: dict[str, list[Finding]] = defaultdict(list)
    for finding in ordered:
        groups[finding.capability].append(finding)

    capabilities = {}
    for name in sorted(groups):
        items = groups[name]
        max_sev = max((f.severity for f in items), key=lambda s: SEVERITY_ORDER[s])
        capabilities[name] = {
            "count": len(items),
            "max_severity": max_sev,
            "rules": sorted({f.rule_id for f in items}),
        }

    base = sum(SEVERITY_WEIGHT[f.severity] for f in ordered)
    diversity_bonus = max(0, len(capabilities) - 1) * 2
    risk_score = min(100, base + diversity_bonus)
    max_severity = "info"
    if ordered:
        max_severity = max((f.severity for f in ordered), key=lambda s: SEVERITY_ORDER[s])

    return {
        "schema_version": SCHEMA_VERSION,
        "target": target,
        "summary": {
            "finding_count": len(ordered),
            "suppressed_count": len(normalized_suppressed),
            "capability_count": len(capabilities),
            "max_severity": max_severity,
            "risk_score": risk_score,
        },
        "capabilities": capabilities,
        "findings": [f.to_dict() for f in ordered],
        "suppressions": normalized_suppressed,
    }
