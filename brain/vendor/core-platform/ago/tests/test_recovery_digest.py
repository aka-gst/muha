import tempfile
import unittest
from pathlib import Path

from ago.graph import GraphSpec
from ago.provider import DeterministicFakeProvider
from ago.repository import Repository
from ago.replay import run_digest
from ago.scheduler import Scheduler


class RecoveryDigestTests(unittest.TestCase):
    def test_resume_recovers_interrupted_attempt_and_retries_when_budget_allows(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3'); self.addCleanup(repo.close)
            graph_raw={'id':'g','policy':{'max_steps':5},'nodes':[
                {'id':'a','kind':'model','depends_on':[],'input':{'prompt':'x'},'transitions':{'success':'END_SUCCESS'},'max_runs':2}
            ]}
            graph=GraphSpec.from_dict(graph_raw)
            repo.create_run('r','g',graph_raw,'goal','running')
            repo.start_attempt('r','a',1)  # simulate crash while running
            repo.set_kv('r','active_nodes',['a'])
            r=Scheduler(graph,repo,DeterministicFakeProvider([{'text':'recovered'}]),state_dir=Path(td)).run('r','goal')
            self.assertEqual(r.status,'succeeded')
            attempts=repo.list_attempts('r')
            self.assertEqual(attempts[0]['result']['reason'],'interrupted')
            self.assertEqual(attempts[1]['result']['text'],'recovered')

    def test_digest_changes_if_graph_semantics_change(self):
        with tempfile.TemporaryDirectory() as td:
            db1=Path(td)/'a.db'; db2=Path(td)/'b.db'
            r1=Repository(db1); r2=Repository(db2); self.addCleanup(r1.close); self.addCleanup(r2.close)
            for repo,prompt in [(r1,'x'),(r2,'y')]:
                graph={'id':'g','policy':{'max_steps':5},'nodes':[{'id':'a','kind':'model','depends_on':[],'input':{'prompt':prompt},'transitions':{'success':'END_SUCCESS'},'max_runs':1}]}
                Scheduler(GraphSpec.from_dict(graph),repo,DeterministicFakeProvider([{'text':'same'}]),state_dir=Path(td)/prompt).run('r','goal')
            self.assertNotEqual(run_digest(r1,'r'),run_digest(r2,'r'))

if __name__=='__main__': unittest.main()
