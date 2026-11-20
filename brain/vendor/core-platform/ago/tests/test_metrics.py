import tempfile
import unittest
from pathlib import Path

from ago.metrics import compute_run_metrics
from ago.repository import Repository


class MetricsTests(unittest.TestCase):
    def test_metrics_derive_from_persisted_run(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3')
            try:
                graph={'id':'g','nodes':[{'id':'check','kind':'check','transitions':{'success':'END_SUCCESS'}}]}
                repo.create_run('r','g',graph,'goal','running')
                a1=repo.start_attempt('r','check',1)
                repo.finalize_attempt(a1,'failed',{'passed':False,'failures':['x']},event_type='node.failed')
                a2=repo.start_attempt('r','check',2)
                repo.finalize_attempt(a2,'succeeded',{'passed':True,'evidence':['ok']},event_type='node.succeeded')
                repo.record_provider_call('r','writer',provider='fake',model='m',input_tokens=10,output_tokens=5,estimated_cost_usd=.25,latency_ms=7)
                repo.append_event('r','approval.approved',{'node_id':'gate'})
                repo.append_event('r','run.evidence_gate_failed',{'target':'x'})
                repo.set_run_status('r','succeeded')
                m=compute_run_metrics(repo,'r')
                self.assertEqual(m['total_attempts'],2)
                self.assertEqual(m['repair_attempts'],1)
                self.assertEqual(m['model_calls'],1)
                self.assertEqual(m['input_tokens'],10)
                self.assertEqual(m['output_tokens'],5)
                self.assertEqual(m['estimated_cost_usd'],.25)
                self.assertEqual(m['first_pass_checks'],0)
                self.assertEqual(m['checks_total'],1)
                self.assertEqual(m['first_pass_check_rate'],0.0)
                self.assertEqual(m['human_approvals'],1)
                self.assertEqual(m['evidence_gate_failures'],1)
                self.assertEqual(m['terminal_status'],'succeeded')
            finally: repo.close()

    def test_first_pass_rate_counts_distinct_check_nodes(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3')
            try:
                graph={'id':'g','nodes':[{'id':'a','kind':'check','transitions':{}},{'id':'b','kind':'check','transitions':{'success':'END_SUCCESS'}}]}
                repo.create_run('r','g',graph,'goal','running')
                for node,passed in [('a',True),('b',False)]:
                    aid=repo.start_attempt('r',node,1)
                    repo.finalize_attempt(aid,'succeeded' if passed else 'failed',{'passed':passed},event_type='node.succeeded' if passed else 'node.failed')
                m=compute_run_metrics(repo,'r')
                self.assertEqual(m['checks_total'],2)
                self.assertEqual(m['first_pass_checks'],1)
                self.assertEqual(m['first_pass_check_rate'],0.5)
            finally: repo.close()


if __name__=='__main__': unittest.main()
