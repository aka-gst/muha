import tempfile
import unittest
from pathlib import Path

from ago.graph import GraphSpec
from ago.provider import DeterministicFakeProvider
from ago.repository import Repository
from ago.scheduler import Scheduler


class SchedulerBudgetTests(unittest.TestCase):
    def test_budget_exhaustion_stops_before_second_model_call(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3')
            self.addCleanup(repo.close)
            graph=GraphSpec.from_dict({"id":"g","policy":{"max_steps":10,"max_model_calls":1},"nodes":[
                {"id":"a","kind":"model","depends_on":[],"input":{"prompt":"a"},"transitions":{},"max_runs":1},
                {"id":"b","kind":"model","depends_on":["a"],"input":{"prompt":"b"},"transitions":{"success":"END_SUCCESS"},"max_runs":1}
            ]})
            p=DeterministicFakeProvider([{"text":"A"},{"text":"B"}])
            r=Scheduler(graph,repo,p,state_dir=Path(td)).run('r','goal')
            self.assertEqual(r.status,'budget_exhausted')
            self.assertEqual(p.calls,1)
            self.assertEqual(repo.get_kv('r','budget')['model_calls'],1)

if __name__=='__main__': unittest.main()

class ParallelSchedulerBudgetTests(unittest.TestCase):
    def test_parallel_batch_commits_already_reserved_job_before_budget_exhaustion(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3')
            self.addCleanup(repo.close)
            graph=GraphSpec.from_dict({"id":"g","policy":{"max_steps":10,"max_parallel":2,"max_model_calls":1},"nodes":[
                {"id":"a","kind":"model","depends_on":[],"input":{"prompt":"a"},"transitions":{},"max_runs":1},
                {"id":"b","kind":"model","depends_on":[],"input":{"prompt":"b"},"transitions":{},"max_runs":1},
                {"id":"m","kind":"merge","depends_on":["a","b"],"input":{},"transitions":{"success":"END_SUCCESS"},"max_runs":1}
            ]})
            p=DeterministicFakeProvider([{"text":"A"},{"text":"B"}])
            r=Scheduler(graph,repo,p,state_dir=Path(td)).run('r','goal')
            self.assertEqual(r.status,'budget_exhausted')
            self.assertEqual(p.calls,1)
            attempts=repo.list_attempts('r')
            self.assertEqual([(a['node_id'], a['status']) for a in attempts], [('a','succeeded')])
            self.assertEqual(r.outputs['a']['text'],'A')
            self.assertNotIn('b',r.outputs)

    def test_wall_budget_applies_before_non_model_nodes(self):
        import tempfile
        from pathlib import Path
        from ago.graph import GraphSpec
        from ago.provider import DeterministicFakeProvider
        from ago.repository import Repository
        from ago.scheduler import Scheduler
        with tempfile.TemporaryDirectory() as td:
            graph=GraphSpec.from_dict({'id':'wall','policy':{'max_wall_seconds':0},'nodes':[
                {'id':'merge','kind':'merge','transitions':{'success':'END_SUCCESS'}}
            ]})
            repo=Repository(Path(td)/'db.sqlite3')
            try:
                result=Scheduler(graph,repo,DeterministicFakeProvider([]),state_dir=td).run('r','goal')
                self.assertEqual(result.status,'budget_exhausted')
                self.assertEqual(repo.list_attempts('r'),[])
            finally: repo.close()
