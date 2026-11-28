import json
import threading
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import pytest

from capatrail.history import HistoryStore
from capatrail.hosted import create_server
from capatrail.monitor import build_monitor_payload, validate_monitor_payload


def _payload():
    manifest = {
        "summary": {"risk_score": 7, "finding_count": 1, "capability_count": 1, "max_severity": "high"},
        "capabilities": {"shell.execute": {"count": 1, "max_severity": "high", "rules": ["CT001"]}},
        "findings": [{"fingerprint": "b" * 32, "rule_id": "CT001", "severity": "high", "capability": "shell.execute", "cwe": "CWE-78"}],
    }
    return build_monitor_payload("demo", manifest, source_url="https://github.com/example/demo")


def test_monitor_payload_validator_rejects_evidence_and_path():
    bad = _payload()
    bad["findings"][0]["evidence"] = "secret"
    with pytest.raises(ValueError, match="unknown finding fields"):
        validate_monitor_payload(bad)


def test_hosted_receiver_requires_auth_and_stores_sanitized_scan(tmp_path):
    store = HistoryStore(tmp_path / "hosted.db")
    server = create_server("127.0.0.1", 0, store=store, api_key="secret-token")
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{server.server_address[1]}"
    try:
        with urlopen(base + "/healthz") as response:
            assert json.load(response) == {"ok": True}

        request = Request(base + "/v1/scans", data=json.dumps(_payload()).encode(), headers={"Content-Type": "application/json"}, method="POST")
        with pytest.raises(HTTPError) as exc:
            urlopen(request)
        assert exc.value.code == 401

        request.add_header("Authorization", "Bearer secret-token")
        with urlopen(request) as response:
            body = json.load(response)
        assert body["stored"] is True
        assert body["first_scan"] is True

        catalog_req = Request(base + "/v1/catalog", headers={"Authorization": "Bearer secret-token"})
        with urlopen(catalog_req) as response:
            catalog = json.load(response)
        assert catalog["targets"][0]["name"] == "demo"
        encoded = json.dumps(catalog)
        assert "evidence" not in encoded
        assert "path" not in encoded
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=2)


def test_push_cli_scans_locally_and_posts_sanitized_payload(tmp_path, capsys, monkeypatch):
    from capatrail.cli import main
    repo = tmp_path / "repo"
    repo.mkdir()
    (repo / "tool.py").write_text("import os\nos.system('private-command')\n", encoding="utf-8")
    store = HistoryStore(tmp_path / "hosted.db")
    server = create_server("127.0.0.1", 0, store=store, api_key="secret-token")
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    endpoint = f"http://127.0.0.1:{server.server_address[1]}"
    monkeypatch.setenv("CAPATRAIL_API_KEY", "secret-token")
    try:
        assert main(["push", str(repo), "--name", "demo", "--endpoint", endpoint, "--allow-http"]) == 0
        response = json.loads(capsys.readouterr().out)
        assert response["stored"] is True
        catalog = store.catalog()
        assert catalog["targets"][0]["finding_count"] if "finding_count" in catalog["targets"][0] else catalog["targets"][0]["summary"]["finding_count"] == 1
        with store._connect() as db:
            raw = db.execute("SELECT manifest_json FROM scans LIMIT 1").fetchone()[0]
        assert "private-command" not in raw
        assert "tool.py" not in raw
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=2)


def test_push_cli_rejects_plain_http_without_explicit_opt_in(tmp_path, capsys, monkeypatch):
    from capatrail.cli import main
    repo = tmp_path / "repo"
    repo.mkdir()
    (repo / "tool.py").write_text("print('ok')\n", encoding="utf-8")
    monkeypatch.setenv("CAPATRAIL_API_KEY", "secret-token")
    rc = main(["push", str(repo), "--name", "demo", "--endpoint", "http://example.test"])
    assert rc == 1
    assert "HTTPS" in capsys.readouterr().err
