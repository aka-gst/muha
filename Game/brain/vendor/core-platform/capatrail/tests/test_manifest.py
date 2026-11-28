from capatrail.models import Finding
from capatrail.manifest import build_manifest


def f(rule_id, severity, capability):
    return Finding(rule_id, rule_id, severity, capability, "x.py", 1, "e", "d")


def test_manifest_aggregates_capabilities_and_risk():
    m = build_manifest("demo", [
        f("A", "high", "shell.execute"),
        f("B", "high", "shell.execute"),
        f("C", "critical", "secrets.credentials"),
    ])
    assert m["target"] == "demo"
    assert m["summary"]["finding_count"] == 3
    assert m["capabilities"]["shell.execute"]["count"] == 2
    assert m["capabilities"]["shell.execute"]["max_severity"] == "high"
    assert m["capabilities"]["secrets.credentials"]["max_severity"] == "critical"
    assert 0 < m["summary"]["risk_score"] <= 100


def test_manifest_is_deterministic_for_finding_order():
    a = f("A", "medium", "network.http")
    b = f("B", "high", "shell.execute")
    assert build_manifest("x", [a, b]) == build_manifest("x", [b, a])
