from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _dumps(value: Any) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def _loads(value: str | None) -> Any:
    return None if value is None else json.loads(value)


class Repository:
    def __init__(self, path: str | Path):
        self.path = str(path)
        self.conn = sqlite3.connect(self.path)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("PRAGMA foreign_keys=ON")
        self.conn.execute("PRAGMA journal_mode=WAL")
        self._migrate()

    def close(self) -> None:
        self.conn.close()

    def _migrate(self) -> None:
        self.conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS runs(
              id TEXT PRIMARY KEY,
              graph_id TEXT NOT NULL,
              graph_json TEXT NOT NULL,
              goal TEXT NOT NULL,
              status TEXT NOT NULL,
              created_at TEXT NOT NULL,
              updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS node_attempts(
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
              node_id TEXT NOT NULL,
              run_index INTEGER NOT NULL,
              status TEXT NOT NULL,
              result_json TEXT,
              started_at TEXT NOT NULL,
              finished_at TEXT,
              UNIQUE(run_id,node_id,run_index)
            );
            CREATE TABLE IF NOT EXISTS events(
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
              seq INTEGER NOT NULL,
              type TEXT NOT NULL,
              payload_json TEXT NOT NULL,
              created_at TEXT NOT NULL,
              UNIQUE(run_id,seq)
            );
            CREATE TABLE IF NOT EXISTS approvals(
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
              node_id TEXT NOT NULL,
              decision TEXT NOT NULL,
              actor TEXT NOT NULL,
              reason TEXT NOT NULL,
              created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS provider_calls(
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
              node_id TEXT NOT NULL,
              provider TEXT NOT NULL,
              model TEXT NOT NULL,
              input_tokens INTEGER NOT NULL DEFAULT 0,
              output_tokens INTEGER NOT NULL DEFAULT 0,
              estimated_cost_usd REAL NOT NULL DEFAULT 0,
              latency_ms INTEGER NOT NULL DEFAULT 0,
              metadata_json TEXT NOT NULL DEFAULT '{}',
              created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS artifacts(
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
              logical_name TEXT NOT NULL,
              digest TEXT NOT NULL,
              path TEXT NOT NULL,
              size INTEGER NOT NULL,
              mime TEXT,
              producer_node TEXT NOT NULL,
              source_nodes_json TEXT NOT NULL,
              created_at TEXT NOT NULL,
              UNIQUE(run_id,logical_name,digest)
            );
            CREATE TABLE IF NOT EXISTS run_kv(
              run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
              key TEXT NOT NULL,
              value_json TEXT NOT NULL,
              updated_at TEXT NOT NULL,
              PRIMARY KEY(run_id,key)
            );


            CREATE TABLE IF NOT EXISTS experiments(
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              subject TEXT NOT NULL,
              baseline_id TEXT NOT NULL,
              candidate_id TEXT NOT NULL,
              receipt_json TEXT NOT NULL,
              created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS opportunities(
              id TEXT PRIMARY KEY,
              title TEXT NOT NULL,
              candidate_json TEXT NOT NULL,
              score REAL NOT NULL,
              created_at TEXT NOT NULL,
              updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS skill_proposals(
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              name TEXT NOT NULL,
              version TEXT NOT NULL,
              instructions TEXT NOT NULL,
              evidence_json TEXT NOT NULL,
              source_opportunity_id TEXT,
              status TEXT NOT NULL DEFAULT 'pending',
              actor TEXT,
              decision_reason TEXT,
              created_at TEXT NOT NULL,
              decided_at TEXT,
              UNIQUE(name,version)
            );
            CREATE TABLE IF NOT EXISTS memory_proposals(
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
              key TEXT NOT NULL,
              value_json TEXT NOT NULL,
              producer_node TEXT NOT NULL,
              source_nodes_json TEXT NOT NULL,
              rationale TEXT NOT NULL,
              status TEXT NOT NULL DEFAULT 'pending',
              actor TEXT,
              decision_reason TEXT,
              created_at TEXT NOT NULL,
              decided_at TEXT
            );
            """
        )
        cols = {r[1] for r in self.conn.execute("PRAGMA table_info(runs)").fetchall()}
        if "task_contract_json" not in cols:
            self.conn.execute("ALTER TABLE runs ADD COLUMN task_contract_json TEXT")
        self.conn.commit()

    def create_run(self, run_id: str, graph_id: str, graph: dict[str, Any], goal: str, status: str = "created",
                   task_contract: dict[str, Any] | None = None) -> None:
        now = utc_now()
        self.conn.execute(
            "INSERT INTO runs(id,graph_id,graph_json,goal,status,created_at,updated_at,task_contract_json) VALUES(?,?,?,?,?,?,?,?)",
            (run_id, graph_id, _dumps(graph), goal, status, now, now, _dumps(task_contract) if task_contract is not None else None),
        )
        self.conn.commit()

    def list_runs(self) -> list[dict[str, Any]]:
        rows = self.conn.execute("SELECT * FROM runs ORDER BY created_at, id").fetchall()
        out=[]
        for r in rows:
            d=dict(r); d["graph"]=_loads(d.pop("graph_json")); d["task_contract"]=_loads(d.pop("task_contract_json", None)); out.append(d)
        return out

    def get_run(self, run_id: str) -> dict[str, Any] | None:
        r = self.conn.execute("SELECT * FROM runs WHERE id=?", (run_id,)).fetchone()
        if not r:
            return None
        d = dict(r); d["graph"] = _loads(d.pop("graph_json")); d["task_contract"] = _loads(d.pop("task_contract_json", None)); return d

    def set_run_status(self, run_id: str, status: str) -> None:
        self.conn.execute("UPDATE runs SET status=?, updated_at=? WHERE id=?", (status, utc_now(), run_id))
        self.conn.commit()

    def append_event(self, run_id: str, event_type: str, payload: dict[str, Any]) -> int:
        with self.conn:
            seq = self.conn.execute("SELECT COALESCE(MAX(seq),0)+1 FROM events WHERE run_id=?", (run_id,)).fetchone()[0]
            self.conn.execute("INSERT INTO events(run_id,seq,type,payload_json,created_at) VALUES(?,?,?,?,?)",
                              (run_id, seq, event_type, _dumps(payload), utc_now()))
        return int(seq)

    def list_events(self, run_id: str) -> list[dict[str, Any]]:
        rows = self.conn.execute("SELECT * FROM events WHERE run_id=? ORDER BY seq", (run_id,)).fetchall()
        out=[]
        for r in rows:
            d=dict(r); d["payload"]=_loads(d.pop("payload_json")); out.append(d)
        return out

    def start_attempt(self, run_id: str, node_id: str, run_index: int, status: str = "running") -> int:
        cur = self.conn.execute(
            "INSERT INTO node_attempts(run_id,node_id,run_index,status,started_at) VALUES(?,?,?,?,?)",
            (run_id,node_id,run_index,status,utc_now()),
        )
        self.conn.commit(); return int(cur.lastrowid)

    def finalize_attempt(self, attempt_id: int, status: str, result: dict[str, Any], *, event_type: str) -> None:
        now=utc_now()
        with self.conn:
            row=self.conn.execute("SELECT run_id,node_id,run_index FROM node_attempts WHERE id=?",(attempt_id,)).fetchone()
            if not row:
                raise KeyError(attempt_id)
            self.conn.execute("UPDATE node_attempts SET status=?,result_json=?,finished_at=? WHERE id=?",
                              (status,_dumps(result),now,attempt_id))
            seq=self.conn.execute("SELECT COALESCE(MAX(seq),0)+1 FROM events WHERE run_id=?",(row["run_id"],)).fetchone()[0]
            payload={"node_id":row["node_id"],"run_index":row["run_index"],"attempt_id":attempt_id,"result":result}
            self.conn.execute("INSERT INTO events(run_id,seq,type,payload_json,created_at) VALUES(?,?,?,?,?)",
                              (row["run_id"],seq,event_type,_dumps(payload),now))

    def get_attempt(self, attempt_id: int) -> dict[str, Any] | None:
        r=self.conn.execute("SELECT * FROM node_attempts WHERE id=?",(attempt_id,)).fetchone()
        if not r: return None
        d=dict(r); d["result"]=_loads(d.pop("result_json")); return d

    def list_attempts(self, run_id: str) -> list[dict[str, Any]]:
        rows=self.conn.execute("SELECT * FROM node_attempts WHERE run_id=? ORDER BY id",(run_id,)).fetchall()
        out=[]
        for r in rows:
            d=dict(r); d["result"]=_loads(d.pop("result_json")); out.append(d)
        return out

    def recover_interrupted(self, run_id: str) -> int:
        rows=self.conn.execute("SELECT id FROM node_attempts WHERE run_id=? AND status='running'",(run_id,)).fetchall()
        for r in rows:
            self.finalize_attempt(r["id"],"failed",{"reason":"interrupted"},event_type="node.interrupted")
        return len(rows)


    def record_provider_call(self, run_id: str, node_id: str, *, provider: str, model: str, input_tokens: int = 0,
                             output_tokens: int = 0, estimated_cost_usd: float = 0.0, latency_ms: int = 0,
                             metadata: dict[str, Any] | None = None) -> int:
        cur = self.conn.execute(
            "INSERT INTO provider_calls(run_id,node_id,provider,model,input_tokens,output_tokens,estimated_cost_usd,latency_ms,metadata_json,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
            (run_id,node_id,provider,model,int(input_tokens),int(output_tokens),float(estimated_cost_usd),int(latency_ms),_dumps(metadata or {}),utc_now()),
        )
        self.conn.commit()
        return int(cur.lastrowid)

    def list_provider_calls(self, run_id: str) -> list[dict[str, Any]]:
        rows = self.conn.execute("SELECT * FROM provider_calls WHERE run_id=? ORDER BY id", (run_id,)).fetchall()
        out=[]
        for r in rows:
            d=dict(r); d["metadata"]=_loads(d.pop("metadata_json")); out.append(d)
        return out

    def register_artifact(self, artifact: Any) -> int:
        cur = self.conn.execute(
            "INSERT OR IGNORE INTO artifacts(run_id,logical_name,digest,path,size,mime,producer_node,source_nodes_json,created_at) VALUES(?,?,?,?,?,?,?,?,?)",
            (artifact.run_id,artifact.logical_name,artifact.digest,artifact.path,artifact.size,artifact.mime,artifact.producer_node,_dumps(list(artifact.source_nodes)),artifact.created_at),
        )
        self.conn.commit()
        return int(cur.lastrowid or 0)

    def list_artifacts(self, run_id: str) -> list[dict[str, Any]]:
        rows = self.conn.execute("SELECT * FROM artifacts WHERE run_id=? ORDER BY id", (run_id,)).fetchall()
        out=[]
        for r in rows:
            d=dict(r); d["source_nodes"]=_loads(d.pop("source_nodes_json")); out.append(d)
        return out

    def record_approval(self, run_id: str, node_id: str, decision: str, *, actor: str, reason: str = "") -> int:
        if decision not in {"approved", "rejected"}:
            raise ValueError("decision must be approved or rejected")
        run = self.get_run(run_id)
        if run is None:
            raise KeyError(run_id)
        nodes = run.get("graph", {}).get("nodes", [])
        if not any(isinstance(n, dict) and n.get("id") == node_id and n.get("kind") == "human_gate" for n in nodes):
            raise ValueError(f"approval target is not a human_gate node: {node_id}")
        waiting = self.conn.execute(
            "SELECT 1 FROM node_attempts WHERE run_id=? AND node_id=? AND status='waiting_approval' ORDER BY id DESC LIMIT 1",
            (run_id, node_id),
        ).fetchone()
        if waiting is None:
            raise ValueError(f"human_gate is not currently waiting for approval: {node_id}")
        cur = self.conn.execute(
            "INSERT INTO approvals(run_id,node_id,decision,actor,reason,created_at) VALUES(?,?,?,?,?,?)",
            (run_id,node_id,decision,actor,reason,utc_now()),
        )
        self.conn.commit()
        self.append_event(run_id, f"approval.{decision}", {"node_id":node_id,"actor":actor,"reason":reason})
        return int(cur.lastrowid)

    def get_latest_approval(self, run_id: str, node_id: str) -> dict[str, Any] | None:
        row = self.conn.execute(
            "SELECT * FROM approvals WHERE run_id=? AND node_id=? ORDER BY id DESC LIMIT 1",
            (run_id,node_id),
        ).fetchone()
        return None if row is None else dict(row)

    def set_kv(self, run_id: str, key: str, value: Any) -> None:
        self.conn.execute(
            "INSERT INTO run_kv(run_id,key,value_json,updated_at) VALUES(?,?,?,?) "
            "ON CONFLICT(run_id,key) DO UPDATE SET value_json=excluded.value_json,updated_at=excluded.updated_at",
            (run_id,key,_dumps(value),utc_now()),
        ); self.conn.commit()

    def get_kv(self, run_id: str, key: str, default: Any=None) -> Any:
        row=self.conn.execute("SELECT value_json FROM run_kv WHERE run_id=? AND key=?",(run_id,key)).fetchone()
        return default if row is None else _loads(row[0])
    def propose_memory(self, run_id: str, key: str, value: Any, *, producer_node: str, source_nodes: list[str], rationale: str) -> int:
        if not isinstance(key, str) or not key:
            raise ValueError('memory key must be non-empty')
        cur=self.conn.execute(
            "INSERT INTO memory_proposals(run_id,key,value_json,producer_node,source_nodes_json,rationale,status,created_at) VALUES(?,?,?,?,?,?,?,?)",
            (run_id,key,_dumps(value),producer_node,_dumps(list(source_nodes)),rationale,'pending',utc_now()),
        )
        self.conn.commit()
        pid=int(cur.lastrowid)
        self.append_event(run_id,'memory.proposed',{'proposal_id':pid,'key':key,'producer_node':producer_node})
        return pid

    def decide_memory(self, run_id: str, proposal_id: int, decision: str, *, actor: str, reason: str='') -> None:
        if decision not in {'approved','rejected'}:
            raise ValueError('decision must be approved or rejected')
        row=self.conn.execute("SELECT * FROM memory_proposals WHERE id=? AND run_id=?",(proposal_id,run_id)).fetchone()
        if row is None:
            raise KeyError(proposal_id)
        if row['status'] != 'pending':
            raise ValueError('memory proposal already decided')
        self.conn.execute(
            "UPDATE memory_proposals SET status=?,actor=?,decision_reason=?,decided_at=? WHERE id=?",
            (decision,actor,reason,utc_now(),proposal_id),
        )
        self.conn.commit()
        self.append_event(run_id,f'memory.{decision}',{'proposal_id':proposal_id,'key':row['key'],'actor':actor,'reason':reason})

    def list_memory_proposals(self, run_id: str) -> list[dict[str, Any]]:
        rows=self.conn.execute("SELECT * FROM memory_proposals WHERE run_id=? ORDER BY id",(run_id,)).fetchall()
        out=[]
        for r in rows:
            d=dict(r); d['value']=_loads(d.pop('value_json')); d['source_nodes']=_loads(d.pop('source_nodes_json')); out.append(d)
        return out

    def get_memory(self, run_id: str, key: str) -> Any:
        row=self.conn.execute(
            "SELECT value_json FROM memory_proposals WHERE run_id=? AND key=? AND status='approved' ORDER BY id DESC LIMIT 1",
            (run_id,key),
        ).fetchone()
        return None if row is None else _loads(row[0])

    def list_memory(self, run_id: str) -> dict[str, Any]:
        rows=self.conn.execute(
            "SELECT key,value_json,id FROM memory_proposals WHERE run_id=? AND status='approved' ORDER BY id",(run_id,)
        ).fetchall()
        out={}
        for r in rows:
            out[r['key']]=_loads(r['value_json'])
        return out

    def upsert_opportunity(self, candidate: dict[str, Any]) -> None:
        cid=candidate.get('id'); title=candidate.get('title'); score=candidate.get('score')
        if not isinstance(cid,str) or not cid or not isinstance(title,str) or not title:
            raise ValueError('opportunity id/title required')
        now=utc_now()
        self.conn.execute(
            "INSERT INTO opportunities(id,title,candidate_json,score,created_at,updated_at) VALUES(?,?,?,?,?,?) "
            "ON CONFLICT(id) DO UPDATE SET title=excluded.title,candidate_json=excluded.candidate_json,score=excluded.score,updated_at=excluded.updated_at",
            (cid,title,_dumps(candidate),float(score),now,now),
        ); self.conn.commit()

    def list_opportunities(self) -> list[dict[str, Any]]:
        rows=self.conn.execute("SELECT candidate_json,score,created_at,updated_at FROM opportunities ORDER BY score DESC,id").fetchall()
        out=[]
        for r in rows:
            d=_loads(r['candidate_json']); d['score']=float(r['score']); d['created_at']=r['created_at']; d['updated_at']=r['updated_at']; out.append(d)
        return out

    def propose_skill(self, name: str, version: str, instructions: str, *, evidence: dict[str, Any], source_opportunity_id: str | None=None) -> int:
        cur=self.conn.execute(
            "INSERT INTO skill_proposals(name,version,instructions,evidence_json,source_opportunity_id,status,created_at) VALUES(?,?,?,?,?,'pending',?)",
            (name,version,instructions,_dumps(evidence),source_opportunity_id,utc_now()),
        ); self.conn.commit(); return int(cur.lastrowid)

    def decide_skill(self, proposal_id: int, decision: str, *, actor: str, reason: str='') -> None:
        if decision not in {'approved','rejected'}: raise ValueError('decision must be approved or rejected')
        row=self.conn.execute("SELECT status FROM skill_proposals WHERE id=?",(proposal_id,)).fetchone()
        if row is None: raise KeyError(proposal_id)
        if row['status'] != 'pending': raise ValueError('skill proposal already decided')
        self.conn.execute("UPDATE skill_proposals SET status=?,actor=?,decision_reason=?,decided_at=? WHERE id=?",(decision,actor,reason,utc_now(),proposal_id)); self.conn.commit()

    def list_skill_proposals(self) -> list[dict[str, Any]]:
        rows=self.conn.execute("SELECT * FROM skill_proposals ORDER BY id").fetchall(); out=[]
        for r in rows:
            d=dict(r); d['evidence']=_loads(d.pop('evidence_json')); out.append(d)
        return out

    def list_approved_skills(self) -> list[dict[str, Any]]:
        rows=self.conn.execute("SELECT * FROM skill_proposals WHERE status='approved' ORDER BY name,version,id").fetchall(); out=[]
        for r in rows:
            d=dict(r); d['evidence']=_loads(d.pop('evidence_json')); out.append(d)
        return out

    def record_experiment(self, subject: str, baseline_id: str, candidate_id: str, receipt: dict[str, Any]) -> int:
        if not all(isinstance(x,str) and x for x in (subject,baseline_id,candidate_id)):
            raise ValueError('experiment identifiers must be non-empty strings')
        cur=self.conn.execute(
            "INSERT INTO experiments(subject,baseline_id,candidate_id,receipt_json,created_at) VALUES(?,?,?,?,?)",
            (subject,baseline_id,candidate_id,_dumps(receipt),utc_now()),
        ); self.conn.commit(); return int(cur.lastrowid)

    def list_experiments(self) -> list[dict[str, Any]]:
        rows=self.conn.execute("SELECT * FROM experiments ORDER BY id").fetchall(); out=[]
        for r in rows:
            d=dict(r); d['receipt']=_loads(d.pop('receipt_json')); out.append(d)
        return out

    def get_experiment(self, experiment_id: int) -> dict[str, Any] | None:
        row=self.conn.execute("SELECT * FROM experiments WHERE id=?",(experiment_id,)).fetchone()
        if row is None: return None
        d=dict(row); d['receipt']=_loads(d.pop('receipt_json')); return d

