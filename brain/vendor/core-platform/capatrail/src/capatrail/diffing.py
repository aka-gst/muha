from __future__ import annotations
from .models import SEVERITY_ORDER

DANGEROUS_LEVEL = SEVERITY_ORDER["high"]


def diff_manifests(old: dict, new: dict) -> dict:
    old_caps = old.get("capabilities", {})
    new_caps = new.get("capabilities", {})
    introduced = sorted(set(new_caps) - set(old_caps))
    removed = sorted(set(old_caps) - set(new_caps))
    common = sorted(set(old_caps) & set(new_caps))
    severity_increased = [
        cap for cap in common
        if SEVERITY_ORDER[new_caps[cap]["max_severity"]] > SEVERITY_ORDER[old_caps[cap]["max_severity"]]
    ]
    count_increased = [cap for cap in common if new_caps[cap]["count"] > old_caps[cap]["count"]]
    introduced_dangerous = [
        {"capability": cap, "severity": new_caps[cap]["max_severity"]}
        for cap in introduced if SEVERITY_ORDER[new_caps[cap]["max_severity"]] >= DANGEROUS_LEVEL
    ]
    dangerous_escalations = [
        {"capability": cap, "from": old_caps[cap]["max_severity"], "to": new_caps[cap]["max_severity"]}
        for cap in severity_increased if SEVERITY_ORDER[new_caps[cap]["max_severity"]] >= DANGEROUS_LEVEL
    ]
    old_findings = {f.get("fingerprint"): f for f in old.get("findings", []) if f.get("fingerprint")}
    new_findings = {f.get("fingerprint"): f for f in new.get("findings", []) if f.get("fingerprint")}
    introduced_findings = [new_findings[fp] for fp in sorted(set(new_findings) - set(old_findings))]
    removed_findings = [old_findings[fp] for fp in sorted(set(old_findings) - set(new_findings))]
    return {
        "introduced": introduced,
        "removed": removed,
        "severity_increased": severity_increased,
        "count_increased": count_increased,
        "introduced_dangerous": introduced_dangerous,
        "dangerous_escalations": dangerous_escalations,
        "introduced_findings": introduced_findings,
        "removed_findings": removed_findings,
    }
