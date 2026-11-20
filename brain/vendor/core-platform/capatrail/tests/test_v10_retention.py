from capatrail.history import HistoryStore


def _manifest(risk: int, finding_count: int = 0) -> dict:
    return {
        "summary": {
            "risk_score": risk,
            "finding_count": finding_count,
            "capability_count": 0,
            "max_severity": "info",
        },
        "capabilities": {},
        "findings": [],
    }


def test_prune_dry_run_does_not_delete(tmp_path):
    store = HistoryStore(tmp_path / "history.db")
    for idx in range(4):
        store.record("demo", _manifest(idx), created_at=f"2026-09-10T0{idx}:00:00+00:00")
    result = store.prune(keep_latest=2, apply=False)
    assert result["would_delete"] == 2
    assert result["deleted"] == 0
    assert len(store.list_scans("demo")) == 4


def test_prune_apply_keeps_latest_per_target(tmp_path):
    store = HistoryStore(tmp_path / "history.db")
    for name in ("alpha", "beta"):
        for idx in range(4):
            store.record(name, _manifest(idx), created_at=f"2026-09-10T0{idx}:00:00+00:00")
    result = store.prune(keep_latest=2, apply=True)
    assert result["would_delete"] == 4
    assert result["deleted"] == 4
    assert [row["risk_score"] for row in store.list_scans("alpha")] == [3, 2]
    assert [row["risk_score"] for row in store.list_scans("beta")] == [3, 2]


def test_prune_can_scope_to_one_target(tmp_path):
    store = HistoryStore(tmp_path / "history.db")
    for name in ("alpha", "beta"):
        for idx in range(3):
            store.record(name, _manifest(idx), created_at=f"2026-09-10T0{idx}:00:00+00:00")
    store.prune(keep_latest=1, name="alpha", apply=True)
    assert len(store.list_scans("alpha")) == 1
    assert len(store.list_scans("beta")) == 3


def test_prune_rejects_invalid_keep_latest(tmp_path):
    store = HistoryStore(tmp_path / "history.db")
    try:
        store.prune(keep_latest=0, apply=False)
    except ValueError as exc:
        assert "keep_latest" in str(exc)
    else:
        raise AssertionError("expected ValueError")


def test_prune_cli_is_dry_run_until_apply(tmp_path, capsys):
    from capatrail.cli import main
    db = tmp_path / "history.db"
    store = HistoryStore(db)
    for idx in range(3):
        store.record("demo", _manifest(idx), created_at=f"2026-09-10T0{idx}:00:00+00:00")

    assert main(["prune", "--db", str(db), "--keep-latest", "1"]) == 0
    dry = __import__("json").loads(capsys.readouterr().out)
    assert dry["would_delete"] == 2
    assert dry["deleted"] == 0

    assert main(["prune", "--db", str(db), "--keep-latest", "1", "--apply"]) == 0
    applied = __import__("json").loads(capsys.readouterr().out)
    assert applied["deleted"] == 2
