import unittest

from ago.contract import TaskContract
from ago.graph import GraphSpec
from ago.harness_mode import recommend_harness_mode


class HarnessModeTests(unittest.TestCase):
    def test_short_advisory_graph_is_lean(self):
        g=GraphSpec.from_dict({'id':'g','nodes':[{'id':'m','kind':'model','transitions':{'success':'END_SUCCESS'}}]})
        c=TaskContract.from_dict({'objective':'answer question','harness_mode':'auto'})
        r=recommend_harness_mode(g,c)
        self.assertEqual(r['recommended'],'lean')
        self.assertIn('short_advisory',r['reasons'])

    def test_risky_or_evidence_graph_is_full(self):
        g=GraphSpec.from_dict({'id':'g','nodes':[
            {'id':'m','kind':'model','transitions':{}},
            {'id':'gate','kind':'human_gate','depends_on':['m'],'transitions':{'success':'END_SUCCESS','rejected':'END_FAILURE'}}
        ]})
        c=TaskContract.from_dict({'objective':'act','authority':'external_action','required_evidence':['receipt'],'harness_mode':'auto'})
        r=recommend_harness_mode(g,c)
        self.assertEqual(r['recommended'],'full')
        self.assertIn('external_authority',r['reasons'])
        self.assertIn('required_evidence',r['reasons'])

    def test_explicit_mode_is_respected_but_does_not_change_graph_safety(self):
        g=GraphSpec.from_dict({'id':'g','nodes':[{'id':'m','kind':'model','transitions':{'success':'END_SUCCESS'}}]})
        c=TaskContract.from_dict({'objective':'x','harness_mode':'full'})
        r=recommend_harness_mode(g,c)
        self.assertEqual(r['selected'],'full')
        self.assertEqual(r['recommended'],'full')


if __name__=='__main__': unittest.main()

class HarnessModeMetricsTests(unittest.TestCase):
    def test_metrics_expose_recommendation(self):
        import tempfile
        from pathlib import Path
        from ago.metrics import compute_run_metrics
        from ago.repository import Repository
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3')
            try:
                graph={'id':'g','nodes':[{'id':'m','kind':'model','transitions':{'success':'END_SUCCESS'}}]}
                contract=TaskContract.from_dict({'objective':'x','harness_mode':'auto'})
                repo.create_run('r','g',graph,'x','succeeded',task_contract=contract.to_dict())
                self.assertEqual(compute_run_metrics(repo,'r')['harness_mode']['recommended'],'lean')
            finally: repo.close()
