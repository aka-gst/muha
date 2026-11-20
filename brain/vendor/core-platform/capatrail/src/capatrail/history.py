from __future__ import annotations

import hashlib
import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from .diffing import diff_manifests


SCHEMA = """
CREATE TABLE IF NOT EXISTS targets (
    name TEXT PRIMARY KEY,
    source_url TEXT,
    first_seen_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS scans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    target_name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    manifest_digest TEXT NOT NULL,
    risk_score INTEGER NOT NULL,
    finding_count INTEGER NOT NULL,
    manifest_json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_scans_target_id ON scans(target_name, id DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_scans_target_digest ON scans(target_name, manifest_digest);
"""


def _canonical_json(data: dict) -> str:
    return json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def manifest_digest(manifest: dict) -> str:
    stable = dict(manifest)
    stable.pop("target", None)
    return hashlib.sha256(_canonical_json(stable).encode("utf-8")).hexdigest()


class HistoryStore:
    def __init__(self, path: str | Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as db:
            db.executescript(SCHEMA)
            db.execute(
                """
                INSERT OR IGNORE INTO targets(name, source_url, first_seen_at, last_seen_at)
                SELECT target_name, NULL, MIN(created_at), MAX(created_at)
                FROM scans
                GROUP BY target_name
                """
            )
            db.commit()

    def _connect(self) -> sqlite3.Connection:
        db = sqlite3.connect(self.path)
        db.row_factory = sqlite3.Row
        return db

    def latest_manifest(self, name: str) -> dict | None:
        with self._connect() as db:
            row = db.execute(
                "SELECT manifest_json FROM scans WHERE target_name = ? ORDER BY id DESC LIMIT 1",
                (name,),
            ).fetchone()
        return json.loads(row["manifest_json"]) if row else None

    def record(self, name: str, manifest: dict, *, created_at: str | None = None, source_url: str | None = None) -> dict:
        if not name or not name.strip():
            raise ValueError("history target name must be non-empty")
        previous = self.latest_manifest(name)
        digest = manifest_digest(manifest)
        now = created_at or datetime.now(timezone.utc).replace(microsecond=0).isoformat()
        summary = manifest.get("summary", {})
        stored = True
        with self._connect() as db:
            db.execute(
                """
                INSERT INTO targets(name, source_url, first_seen_at, last_seen_at) VALUES (?, ?, ?, ?)
                ON CONFLICT(name) DO UPDATE SET
                    source_url = COALESCE(excluded.source_url, targets.source_url),
                    last_seen_at = excluded.last_seen_at
                """,
                (name, source_url, now, now),
            )
            existing = db.execute(
                "SELECT id FROM scans WHERE target_name = ? AND manifest_digest = ?",
                (name, digest),
            ).fetchone()
            if existing:
                stored = False
            else:
                db.execute(
                    "INSERT INTO scans(target_name, created_at, manifest_digest, risk_score, finding_count, manifest_json) VALUES (?, ?, ?, ?, ?, ?)",
                    (
                        name,
                        now,
                        digest,
                        int(summary.get("risk_score", 0)),
                        int(summary.get("finding_count", 0)),
                        _canonical_json(manifest),
                    ),
                )
            db.commit()
        return {
            "name": name,
            "created_at": now,
            "stored": stored,
            "first_scan": previous is None,
            "manifest_digest": digest,
            "summary": summary,
            "diff": None if previous is None else diff_manifests(previous, manifest),
        }

    def list_scans(self, name: str, *, limit: int = 20) -> list[dict]:
        if limit < 1 or limit > 1000:
            raise ValueError("history limit must be between 1 and 1000")
        with self._connect() as db:
            rows = db.execute(
                "SELECT id, created_at, manifest_digest, risk_score, finding_count FROM scans WHERE target_name = ? ORDER BY id DESC LIMIT ?",
                (name, limit),
            ).fetchall()
        return [dict(row) for row in rows]

    def prune(self, *, keep_latest: int = 30, name: str | None = None, apply: bool = False) -> dict:
        if keep_latest < 1 or keep_latest > 100000:
            raise ValueError("keep_latest must be between 1 and 100000")
        with self._connect() as db:
            params: list[object] = []
            where = ""
            if name is not None:
                if not name.strip():
                    raise ValueError("history target name must be non-empty")
                where = "WHERE target_name = ?"
                params.append(name)
            rows = db.execute(
                f"SELECT id, target_name FROM scans {where} ORDER BY target_name, id DESC",
                params,
            ).fetchall()
            seen: dict[str, int] = {}
            delete_ids: list[int] = []
            for row in rows:
                target = row["target_name"]
                seen[target] = seen.get(target, 0) + 1
                if seen[target] > keep_latest:
                    delete_ids.append(int(row["id"]))
            if apply and delete_ids:
                db.executemany("DELETE FROM scans WHERE id = ?", [(scan_id,) for scan_id in delete_ids])
                db.commit()
        return {
            "scope": name,
            "keep_latest": keep_latest,
            "would_delete": len(delete_ids),
            "deleted": len(delete_ids) if apply else 0,
            "applied": apply,
        }

    def catalog(self) -> dict:
        with self._connect() as db:
            rows = db.execute(
                """
                SELECT s.target_name, s.created_at, s.manifest_digest, s.risk_score, s.finding_count, s.manifest_json,
                       t.source_url, t.first_seen_at, t.last_seen_at
                FROM scans s
                JOIN (
                    SELECT target_name, MAX(id) AS max_id FROM scans GROUP BY target_name
                ) latest ON latest.max_id = s.id
                JOIN targets t ON t.name = s.target_name
                ORDER BY s.target_name
                """
            ).fetchall()
        targets = []
        for row in rows:
            manifest = json.loads(row["manifest_json"])
            targets.append({
                "name": row["target_name"],
                "created_at": row["created_at"],
                "first_seen_at": row["first_seen_at"],
                "last_seen_at": row["last_seen_at"],
                "source_url": row["source_url"],
                "manifest_digest": row["manifest_digest"],
                "summary": {
                    "risk_score": row["risk_score"],
                    "finding_count": row["finding_count"],
                    "capability_count": manifest.get("summary", {}).get("capability_count", 0),
                    "max_severity": manifest.get("summary", {}).get("max_severity", "info"),
                },
                "capabilities": manifest.get("capabilities", {}),
            })
        return {"version": 1, "targets": targets}
