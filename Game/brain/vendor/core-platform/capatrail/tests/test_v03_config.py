import json
from datetime import date, timedelta
from capatrail.cli import main
from capatrail.config import load_config, apply_suppressions
from capatrail.scanner import scan_path


def test_ignore_glob_excludes_matching_files(tmp_path):
    (tmp_path / "keep.py").write_text("exec(payload)\n", encoding="utf-8")
    vendor = tmp_path / "vendor"
    vendor.mkdir()
    (vendor / "x.py").write_text("exec(payload)\n", encoding="utf-8")
    cfg = {"ignore": ["vendor/**"]}
    findings = scan_path(tmp_path, ignore=cfg["ignore"])
    assert {f.path for f in findings} == {"keep.py"}


def test_active_suppression_requires_reason_and_hides_matching_finding(tmp_path):
    p = tmp_path / "tool.py"
    p.write_text("exec(payload)\n", encoding="utf-8")
    findings = scan_path(tmp_path)
    cfg = {"suppressions": [{"rule_id": "CT003", "path": "tool.py", "reason": "accepted sandbox behavior", "expires": (date.today() + timedelta(days=10)).isoformat()}]}
    active, suppressed = apply_suppressions(findings, cfg)
    assert active == []
    assert len(suppressed) == 1
    assert suppressed[0]["reason"] == "accepted sandbox behavior"


def test_expired_suppression_does_not_hide_finding(tmp_path):
    p = tmp_path / "tool.py"
    p.write_text("exec(payload)\n", encoding="utf-8")
    findings = scan_path(tmp_path)
    cfg = {"suppressions": [{"rule_id": "CT003", "path": "tool.py", "reason": "old exception", "expires": (date.today() - timedelta(days=1)).isoformat()}]}
    active, suppressed = apply_suppressions(findings, cfg)
    assert len(active) == 1
    assert suppressed == []


def test_invalid_suppression_without_reason_fails_closed(tmp_path):
    cfg = tmp_path / ".capatrail.json"
    cfg.write_text(json.dumps({"suppressions": [{"rule_id": "CT003", "path": "tool.py"}]}), encoding="utf-8")
    try:
        load_config(cfg)
    except ValueError as exc:
        assert "reason" in str(exc)
    else:
        raise AssertionError("expected ValueError")
