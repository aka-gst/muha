from capatrail.policy import DEFAULT_POLICY, evaluate_policy
from capatrail.diffing import diff_manifests


def manifest(caps):
    return {
        "schema_version": "1.0",
        "target": "x",
        "summary": {"finding_count": len(caps), "capability_count": len(caps), "max_severity": "high", "risk_score": 10},
        "capabilities": caps,
        "findings": [],
    }


def test_policy_denies_configured_capability():
    m = manifest({"shell.execute": {"count": 1, "max_severity": "high", "rules": ["CT001"]}})
    result = evaluate_policy(m, {"deny": ["shell.execute"], "warn": [], "max_severity": "critical"})
    assert result["passed"] is False
    assert result["violations"][0]["capability"] == "shell.execute"


def test_default_policy_is_not_overly_broad():
    m = manifest({"network.http": {"count": 1, "max_severity": "medium", "rules": ["CT004"]}})
    assert evaluate_policy(m, DEFAULT_POLICY)["passed"] is True


def test_diff_reports_introduced_and_increased_capabilities():
    old = manifest({"network.http": {"count": 1, "max_severity": "medium", "rules": ["CT004"]}})
    new = manifest({
        "network.http": {"count": 2, "max_severity": "high", "rules": ["CT004", "CT005"]},
        "shell.execute": {"count": 1, "max_severity": "high", "rules": ["CT001"]},
    })
    d = diff_manifests(old, new)
    assert "shell.execute" in d["introduced"]
    assert "network.http" in d["severity_increased"]
    assert {x["capability"] for x in d["introduced_dangerous"]} == {"shell.execute"}
