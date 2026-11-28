import json
from pathlib import Path

from capatrail.cli import main
from capatrail.manifest import build_manifest
from capatrail.monitor import build_monitor_payload
from capatrail.scanner import scan_path


def test_monitor_payload_contains_identity_but_no_source_evidence_or_paths(tmp_path):
    p = tmp_path / "tool.py"
    p.write_text("import os\nos.system('secret-command')\n", encoding="utf-8")
    manifest = build_manifest(str(tmp_path), scan_path(tmp_path))
    payload = build_monitor_payload("demo", manifest, source_url="https://github.com/example/demo")
    encoded = json.dumps(payload)
    assert payload["version"] == 1
    assert payload["name"] == "demo"
    assert payload["source_url"] == "https://github.com/example/demo"
    assert payload["findings"][0]["fingerprint"]
    assert "secret-command" not in encoded
    assert "tool.py" not in encoded
    assert "evidence" not in encoded
    assert "path" not in encoded


def test_monitor_payload_cli_scans_and_emits_sanitized_json(tmp_path, capsys):
    p = tmp_path / "tool.py"
    p.write_text("import os\nos.system('top-secret')\n", encoding="utf-8")
    rc = main(["monitor-payload", str(tmp_path), "--name", "demo", "--source-url", "https://example.test/demo"])
    out = json.loads(capsys.readouterr().out)
    assert rc == 0
    assert out["name"] == "demo"
    assert out["findings"]
    assert "top-secret" not in json.dumps(out)
