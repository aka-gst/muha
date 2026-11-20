import json
from pathlib import Path
from capatrail.cli import main

FIX = Path(__file__).parent / "fixtures"


def test_scan_json_outputs_manifest(capsys):
    rc = main(["scan", str(FIX / "dangerous_skill"), "--format", "json"])
    out = json.loads(capsys.readouterr().out)
    assert rc == 0
    assert out["summary"]["finding_count"] >= 5


def test_check_returns_two_for_default_denied_capability():
    rc = main(["check", str(FIX / "dangerous_skill")])
    assert rc == 2


def test_check_returns_zero_for_safe_fixture():
    rc = main(["check", str(FIX / "safe_skill")])
    assert rc == 0


def test_diff_can_fail_on_new_high(tmp_path):
    old = {"schema_version":"1.0","target":"old","summary":{},"capabilities":{},"findings":[]}
    new = {"schema_version":"1.0","target":"new","summary":{},"capabilities":{"shell.execute":{"count":1,"max_severity":"high","rules":["CT001"]}},"findings":[]}
    a, b = tmp_path / "a.json", tmp_path / "b.json"
    a.write_text(json.dumps(old), encoding="utf-8")
    b.write_text(json.dumps(new), encoding="utf-8")
    assert main(["diff", str(a), str(b), "--fail-on-new-high"]) == 2


def test_scan_sarif_outputs_github_compatible_document(capsys):
    rc = main(["scan", str(FIX / "dangerous_skill"), "--format", "sarif"])
    out = json.loads(capsys.readouterr().out)
    assert rc == 0
    assert out["version"] == "2.1.0"
    run = out["runs"][0]
    assert run["tool"]["driver"]["name"] == "CapaTrail"
    assert run["results"]
    assert run["results"][0]["ruleId"].startswith("CT")


def test_diff_fail_on_risk_increase_catches_severity_escalation(tmp_path):
    old = {"schema_version":"1.0","target":"old","summary":{},"capabilities":{"network.http":{"count":1,"max_severity":"medium","rules":["CT004"]}},"findings":[]}
    new = {"schema_version":"1.0","target":"new","summary":{},"capabilities":{"network.http":{"count":2,"max_severity":"high","rules":["CT004","CT005"]}},"findings":[]}
    a, b = tmp_path / "a.json", tmp_path / "b.json"
    a.write_text(json.dumps(old), encoding="utf-8")
    b.write_text(json.dumps(new), encoding="utf-8")
    assert main(["diff", str(a), str(b), "--fail-on-risk-increase"]) == 2
