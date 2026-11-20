import tempfile
import unittest
from pathlib import Path

from ago.graph import GraphSpec
from ago.provider import DeterministicFakeProvider
from ago.repository import Repository
from ago.scheduler import Scheduler


class ApprovalTests(unittest.TestCase):
    def make(self):
        tmp=tempfile.TemporaryDirectory(); self.addCleanup(tmp.cleanup)
        repo=Repository(Path(tmp.name)/'db.sqlite3'); self.addCleanup(repo.close)
        graph=GraphSpec.from_dict({"id":"g","policy":{"max_steps":10},"nodes":[
            {"id":"draft","kind":"model","depends_on":[],"input":{"prompt":"draft"},"transitions":{},"max_runs":1},
            {"id":"gate","kind":"human_gate","depends_on":["draft"],"input":{},"transitions":{"success":"END_SUCCESS","rejected":"END_FAILURE"},"max_runs":1}
        ]})
        p=DeterministicFakeProvider([{"text":"artifact"}])
        s=Scheduler(graph,repo,p,state_dir=Path(tmp.name))
        return repo,p,s

    def test_gate_never_auto_approves_and_resume_uses_explicit_approval(self):
        repo,p,s=self.make()
        first=s.run('r1','goal')
        self.assertEqual(first.status,'waiting_approval')
        self.assertEqual(p.calls,1)
        self.assertIsNone(repo.get_latest_approval('r1','gate'))
        repo.record_approval('r1','gate','approved',actor='human',reason='looks good')
        second=s.run('r1','goal')
        self.assertEqual(second.status,'succeeded')
        self.assertEqual(p.calls,1)

    def test_rejection_ends_failure(self):
        repo,p,s=self.make()
        self.assertEqual(s.run('r1','goal').status,'waiting_approval')
        repo.record_approval('r1','gate','rejected',actor='human',reason='no')
        self.assertEqual(s.run('r1','goal').status,'failed')

if __name__=='__main__': unittest.main()

class ApprovalTargetValidationTests(unittest.TestCase):
    def test_repository_rejects_approval_for_non_gate_node(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3'); self.addCleanup(repo.close)
            graph={'id':'g','nodes':[{'id':'m','kind':'model','transitions':{'success':'END_SUCCESS'}}]}
            repo.create_run('r','g',graph,'goal',status='running')
            with self.assertRaises(ValueError):
                repo.record_approval('r','m','approved',actor='human')

class ApprovalTimingTests(unittest.TestCase):
    def test_gate_cannot_be_preapproved_before_waiting_attempt_exists(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3'); self.addCleanup(repo.close)
            graph={'id':'g','nodes':[{'id':'gate','kind':'human_gate','transitions':{'success':'END_SUCCESS','rejected':'END_FAILURE'}}]}
            repo.create_run('r','g',graph,'goal',status='running')
            with self.assertRaises(ValueError):
                repo.record_approval('r','gate','approved',actor='human')
