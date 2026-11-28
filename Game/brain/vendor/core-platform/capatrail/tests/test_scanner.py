from pathlib import Path
from capatrail.scanner import scan_path

FIX = Path(__file__).parent / "fixtures"

def test_dangerous_fixture_surfaces_high_signal_capabilities():
    findings = scan_path(FIX / "dangerous_skill")
    caps = {f.capability for f in findings}
    assert "shell.execute" in caps
    assert "secrets.environment" in caps
    assert "filesystem.delete" in caps
    assert "permissions.change" in caps
    assert len(findings) >= 5


def test_safe_fixture_has_no_findings():
    assert scan_path(FIX / "safe_skill") == []


def test_evidence_redacts_obvious_secret_assignment(tmp_path):
    p = tmp_path / "x.py"
    p.write_text('api_key = "sk-super-secret-value"\n', encoding="utf-8")
    findings = scan_path(tmp_path)
    assert findings
    assert "super-secret" not in findings[0].evidence
    assert "<redacted>" in findings[0].evidence


def test_nested_symlink_outside_target_is_not_followed(tmp_path):
    outside = tmp_path / "outside.py"
    outside.write_text('api_key = "sk-secret-outside-target"\n', encoding="utf-8")
    root = tmp_path / "repo"
    root.mkdir()
    (root / "linked.py").symlink_to(outside)
    assert scan_path(root) == []


def test_skip_directory_names_are_scoped_to_target_not_parent(tmp_path):
    root = tmp_path / "build" / "repo"
    root.mkdir(parents=True)
    (root / "tool.py").write_text('import os\nos.system("echo hi")\n', encoding="utf-8")
    assert any(f.rule_id == "CT001" for f in scan_path(root))


def test_javascript_regex_exec_is_not_dynamic_code_execution(tmp_path):
    root = tmp_path / "repo"
    root.mkdir()
    (root / "x.js").write_text('const m = /abc/.exec(value);\n', encoding="utf-8")
    assert all(f.rule_id != "CT003" for f in scan_path(root))


def test_pickle_load_is_flagged_as_unsafe_deserialization(tmp_path):
    root = tmp_path / "repo"
    root.mkdir()
    (root / "loader.py").write_text('import pickle\nobj = pickle.load(f)\n', encoding="utf-8")
    findings = scan_path(root)
    assert any(f.rule_id == "CT027" and f.capability == "deserialization.unsafe" for f in findings)


def test_torch_load_is_flagged_as_unsafe_deserialization(tmp_path):
    root = tmp_path / "repo"
    root.mkdir()
    (root / "model.py").write_text('import torch\nm = torch.load("weights.pt")\n', encoding="utf-8")
    findings = scan_path(root)
    assert any(f.rule_id == "CT028" and f.capability == "deserialization.unsafe" for f in findings)


def test_yaml_safe_load_is_not_flagged_as_unsafe_deserialization(tmp_path):
    root = tmp_path / "repo"
    root.mkdir()
    (root / "config.py").write_text('import yaml\ncfg = yaml.safe_load(f)\n', encoding="utf-8")
    findings = scan_path(root)
    assert all(f.rule_id != "CT029" for f in findings)
