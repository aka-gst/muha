import tempfile
import unittest
from pathlib import Path

from ago.experiments import evaluate_experiment
from ago.repository import Repository


class ExperimentTests(unittest.TestCase):
    def test_candidate_must_beat_baseline_without_safety_regression(self):
        baseline={'success_rate':.70,'first_pass_check_rate':.60,'estimated_cost_usd':1.0,'human_interventions':2,'safety_failures':0}
        candidate={'success_rate':.85,'first_pass_check_rate':.75,'estimated_cost_usd':1.05,'human_interventions':1,'safety_failures':0}
        result=evaluate_experiment(baseline,candidate,min_utility_improvement=.03,max_cost_multiplier=1.25)
        self.assertTrue(result['promotion_ready'])
        self.assertGreater(result['candidate_utility'],result['baseline_utility'])

    def test_safety_regression_blocks_promotion(self):
        baseline={'success_rate':.70,'first_pass_check_rate':.60,'estimated_cost_usd':1.0,'human_interventions':2,'safety_failures':0}
        candidate={'success_rate':.95,'first_pass_check_rate':.90,'estimated_cost_usd':.5,'human_interventions':0,'safety_failures':1}
        result=evaluate_experiment(baseline,candidate)
        self.assertFalse(result['promotion_ready'])
        self.assertIn('safety_regression',result['reasons'])

    def test_repository_persists_experiment_receipt(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3')
            try:
                receipt=evaluate_experiment(
                    {'success_rate':.5,'first_pass_check_rate':.5,'estimated_cost_usd':1,'human_interventions':1,'safety_failures':0},
                    {'success_rate':.7,'first_pass_check_rate':.7,'estimated_cost_usd':1,'human_interventions':1,'safety_failures':0},
                )
                eid=repo.record_experiment('skill:test','baseline-v1','candidate-v2',receipt)
                rows=repo.list_experiments()
                self.assertEqual(rows[0]['id'],eid)
                self.assertEqual(rows[0]['subject'],'skill:test')
                self.assertEqual(rows[0]['receipt']['promotion_ready'],receipt['promotion_ready'])
            finally: repo.close()

if __name__=='__main__': unittest.main()

class ExperimentSurfaceTests(unittest.TestCase):
    def test_cli_and_api_list_experiment_receipts(self):
        import io, json, threading, urllib.request
        from contextlib import redirect_stdout
        from ago.api import make_server
        from ago.cli import main
        with tempfile.TemporaryDirectory() as td:
            state=Path(td)/'state'; state.mkdir()
            db=state/'ago.sqlite3'; repo=Repository(db)
            try:
                receipt=evaluate_experiment(
                    {'success_rate':.5,'first_pass_check_rate':.5,'estimated_cost_usd':1,'human_interventions':1,'safety_failures':0},
                    {'success_rate':.8,'first_pass_check_rate':.8,'estimated_cost_usd':1,'human_interventions':0,'safety_failures':0},
                )
                repo.record_experiment('skill:test','base','cand',receipt)
            finally: repo.close()
            out=io.StringIO()
            with redirect_stdout(out):
                self.assertEqual(main(['experiments','--state-dir',str(state)]),0)
            self.assertEqual(json.loads(out.getvalue())[0]['candidate_id'],'cand')
            server=make_server('127.0.0.1',0,db); t=threading.Thread(target=server.serve_forever,daemon=True); t.start()
            try:
                rows=json.load(urllib.request.urlopen(f'http://127.0.0.1:{server.server_port}/experiments'))
                self.assertEqual(rows[0]['subject'],'skill:test')
            finally:
                server.shutdown(); server.server_close(); t.join()

class ExperimentSkillPromotionTests(unittest.TestCase):
    def test_skill_from_experiment_requires_promotion_ready_receipt(self):
        from ago.skills import propose_skill_from_experiment
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3')
            try:
                bad=repo.record_experiment('skill:x','b','c',{'promotion_ready':False,'reasons':['nope']})
                with self.assertRaises(ValueError):
                    propose_skill_from_experiment(repo,name='x',version='2',instructions='better',experiment_id=bad)
                good=repo.record_experiment('skill:x','b','c2',{'promotion_ready':True,'reasons':[]})
                sid=propose_skill_from_experiment(repo,name='x',version='3',instructions='better',experiment_id=good)
                row=repo.list_skill_proposals()[-1]
                self.assertEqual(row['id'],sid)
                self.assertEqual(row['evidence']['experiment_id'],good)
                self.assertEqual(row['status'],'pending')
            finally: repo.close()
