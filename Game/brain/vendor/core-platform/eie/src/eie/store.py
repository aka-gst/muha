from __future__ import annotations
import json, sqlite3, time
from pathlib import Path
from .contracts import SourceRecord, Claim, EvidenceLink, Verdict, IntelligenceEvent

class EIEStore:
    def __init__(self,path: str):
        self.path=str(path); Path(self.path).parent.mkdir(parents=True,exist_ok=True)
        self.db=sqlite3.connect(self.path); self.db.row_factory=sqlite3.Row; self._schema()
    def _schema(self):
        self.db.executescript('''
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS sources(id TEXT PRIMARY KEY,payload TEXT NOT NULL,created_at REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS claims(id TEXT PRIMARY KEY,source_id TEXT NOT NULL,payload TEXT NOT NULL,created_at REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS evidence(claim_id TEXT NOT NULL,source_id TEXT NOT NULL,relation TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(claim_id,source_id,relation));
        CREATE TABLE IF NOT EXISTS verdicts(claim_id TEXT PRIMARY KEY,payload TEXT NOT NULL,updated_at REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,payload TEXT NOT NULL,created_at REAL NOT NULL);
        '''); self.db.commit()
    def close(self): self.db.close()
    def put_source(self,s): self._put('sources',s.id,s.__dict__,'created_at')
    def put_claim(self,c):
        self.db.execute('INSERT OR REPLACE INTO claims VALUES(?,?,?,?)',(c.id,c.source_id,json.dumps(c.__dict__,sort_keys=True),time.time())); self.db.commit()
    def put_evidence(self,e):
        self.db.execute('INSERT OR REPLACE INTO evidence VALUES(?,?,?,?)',(e.claim_id,e.source_id,e.relation,json.dumps(e.__dict__,sort_keys=True))); self.db.commit()
    def put_verdict(self,v): self._put('verdicts',v.claim_id,v.__dict__,'updated_at')
    def put_event(self,e): self._put('events',e.id,e.__dict__,'created_at')
    def _put(self,table,key,payload,timecol):
        self.db.execute(f'INSERT OR REPLACE INTO {table} VALUES(?,?,?)',(key,json.dumps(payload,sort_keys=True),time.time())); self.db.commit()
    def rows(self,table): return [dict(r) for r in self.db.execute(f'SELECT * FROM {table} ORDER BY 1')]
    def load_claims(self): return [Claim(**json.loads(r['payload'])) for r in self.rows('claims')]
    def get_source(self,sid):
        r=self.db.execute('SELECT payload FROM sources WHERE id=?',(sid,)).fetchone(); return SourceRecord(**json.loads(r[0])) if r else None
    def get_claim(self,cid):
        r=self.db.execute('SELECT payload FROM claims WHERE id=?',(cid,)).fetchone(); return Claim(**json.loads(r[0])) if r else None
    def get_verdict(self,cid):
        r=self.db.execute('SELECT payload FROM verdicts WHERE claim_id=?',(cid,)).fetchone(); return Verdict(**json.loads(r[0])) if r else None
