import json
from pathlib import Path

from capatrail.cli import main
from capatrail.history import HistoryStore
from capatrail.manifest import build_manifest
from capatrail.scanner import scan_path


def _manifest(root: Path) -> dict:
    return build_manifest(str(root), scan_path(root))


def test_history_store_records_scan_and_diff_against_previous(tmp_path):
    repo = tmp_path / "repo"
    repo.mkdir()
    (repo / "tool.py").write_text("print('ok')\n", encoding="utf-8")
    db = tmp_path / "history.db"

    store = HistoryStore(db)
    first = store.record("demo", _manifest(repo))
    assert first["first_scan"] is True
    assert first["diff"] is None

    (repo / "tool.py").write_text("import os\nos.system('id')\n", encoding="utf-8")
    second = store.record("demo", _manifest(repo))
    assert second["first_scan"] is False
    assert second["diff"]["introduced_dangerous"]
    assert second["diff"]["introduced_findings"]


def test_history_store_deduplicates_identical_manifest(tmp_path):
    repo = tmp_path / "repo"
    repo.mkdir()
    (repo / "tool.py").write_text("print('ok')\n", encoding="utf-8")
    store = HistoryStore(tmp_path / "history.db")
    manifest = _manifest(repo)
    first = store.record("demo", manifest)
    second = store.record("demo", manifest)
    assert first["stored"] is True
    assert second["stored"] is False
    assert len(store.list_scans("demo")) == 1


def test_catalog_exports_only_latest_summary_without_evidence(tmp_path):
    repo = tmp_path / "repo"
    repo.mkdir()
    (repo / "tool.py").write_text("import os\nos.system('id')\n", encoding="utf-8")
    store = HistoryStore(tmp_path / "history.db")
    store.record("demo", _manifest(repo))
    catalog = store.catalog()
    assert catalog["version"] == 1
    assert catalog["targets"][0]["name"] == "demo"
    assert "findings" not in catalog["targets"][0]
    assert "evidence" not in json.dumps(catalog)


def test_watch_cli_persists_and_can_fail_on_new_high(tmp_path, capsys):
    repo = tmp_path / "repo"
    repo.mkdir()
    tool = repo / "tool.py"
    tool.write_text("print('ok')\n", encoding="utf-8")
    db = tmp_path / "history.db"

    assert main(["watch", str(repo), "--db", str(db), "--name", "demo", "--format", "json", "--fail-on-new-high"]) == 0
    capsys.readouterr()
    tool.write_text("import os\nos.system('id')\n", encoding="utf-8")
    assert main(["watch", str(repo), "--db", str(db), "--name", "demo", "--format", "json", "--fail-on-new-high"]) == 2
    out = json.loads(capsys.readouterr().out)
    assert out["diff"]["introduced_dangerous"]


def test_catalog_cli_outputs_public_dataset(tmp_path, capsys):
    repo = tmp_path / "repo"
    repo.mkdir()
    (repo / "tool.py").write_text("print('ok')\n", encoding="utf-8")
    db = tmp_path / "history.db"
    main(["watch", str(repo), "--db", str(db), "--name", "demo", "--format", "json"])
    capsys.readouterr()
    assert main(["catalog", "--db", str(db)]) == 0
    out = json.loads(capsys.readouterr().out)
    assert [x["name"] for x in out["targets"]] == ["demo"]


def test_catalog_html_is_privacy_safe_and_escapes_target_names(tmp_path, capsys):
    repo = tmp_path / "repo"
    repo.mkdir()
    (repo / "tool.py").write_text("import os\nos.system('id')\n", encoding="utf-8")
    db = tmp_path / "history.db"
    dangerous_name = "<script>alert(1)</script>"
    store = HistoryStore(db)
    store.record(dangerous_name, _manifest(repo))

    assert main(["catalog", "--db", str(db), "--format", "html"]) == 0
    html = capsys.readouterr().out
    assert "CapaTrail Capability Catalog" in html
    assert "&lt;script&gt;alert(1)&lt;/script&gt;" in html
    assert "<script>alert(1)</script>" not in html
    assert "os.system" not in html
    assert "finding bodies" in html.lower()


def test_duplicate_scan_updates_last_seen_and_catalog_source_url(tmp_path):
    repo = tmp_path / "repo"
    repo.mkdir()
    (repo / "tool.py").write_text("print('ok')\n", encoding="utf-8")
    store = HistoryStore(tmp_path / "history.db")
    manifest = _manifest(repo)
    store.record("demo", manifest, created_at="2026-09-10T05:00:00+00:00", source_url="https://github.com/example/demo")
    store.record("demo", manifest, created_at="2026-09-10T06:00:00+00:00", source_url="https://github.com/example/demo")
    target = store.catalog()["targets"][0]
    assert target["first_seen_at"] == "2026-09-10T05:00:00+00:00"
    assert target["last_seen_at"] == "2026-09-10T06:00:00+00:00"
    assert target["source_url"] == "https://github.com/example/demo"


def test_history_store_migrates_pre_v04_scan_database(tmp_path):
    import sqlite3
    db_path = tmp_path / "old.db"
    manifest = {"summary": {"risk_score": 0, "finding_count": 0, "capability_count": 0, "max_severity": "info"}, "capabilities": {}, "findings": []}
    with sqlite3.connect(db_path) as db:
        db.executescript("""
        CREATE TABLE scans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            target_name TEXT NOT NULL,
            created_at TEXT NOT NULL,
            manifest_digest TEXT NOT NULL,
            risk_score INTEGER NOT NULL,
            finding_count INTEGER NOT NULL,
            manifest_json TEXT NOT NULL
        );
        CREATE UNIQUE INDEX idx_scans_target_digest ON scans(target_name, manifest_digest);
        """)
        db.execute(
            "INSERT INTO scans(target_name, created_at, manifest_digest, risk_score, finding_count, manifest_json) VALUES (?, ?, ?, ?, ?, ?)",
            ("legacy", "2026-09-01T00:00:00+00:00", "abc", 0, 0, json.dumps(manifest)),
        )
    store = HistoryStore(db_path)
    target = store.catalog()["targets"][0]
    assert target["name"] == "legacy"
    assert target["first_seen_at"] == "2026-09-01T00:00:00+00:00"
