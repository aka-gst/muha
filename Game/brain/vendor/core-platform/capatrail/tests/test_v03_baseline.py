import json
from capatrail.cli import main


def test_baseline_command_then_scan_suppresses_existing_findings(tmp_path, capsys):
    repo = tmp_path / "repo"
    repo.mkdir()
    (repo / "tool.py").write_text("exec(payload)\n", encoding="utf-8")
    baseline = tmp_path / "baseline.json"

    assert main(["baseline", str(repo), "--output", str(baseline)]) == 0
    saved = json.loads(baseline.read_text(encoding="utf-8"))
    assert saved["fingerprints"]

    assert main(["scan", str(repo), "--baseline", str(baseline), "--format", "json"]) == 0
    out = json.loads(capsys.readouterr().out)
    assert out["summary"]["finding_count"] == 0
    assert out["summary"]["suppressed_count"] == 1


def test_baseline_does_not_hide_new_finding(tmp_path, capsys):
    repo = tmp_path / "repo"
    repo.mkdir()
    p = repo / "tool.py"
    p.write_text("exec(payload)\n", encoding="utf-8")
    baseline = tmp_path / "baseline.json"
    assert main(["baseline", str(repo), "--output", str(baseline)]) == 0
    p.write_text("exec(payload)\nimport os\nos.system('id')\n", encoding="utf-8")
    assert main(["scan", str(repo), "--baseline", str(baseline), "--format", "json"]) == 0
    out = json.loads(capsys.readouterr().out)
    assert out["summary"]["finding_count"] == 1
    assert out["findings"][0]["rule_id"] == "CT001"
