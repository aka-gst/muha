import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path

from ago.cli import main
from ago.repository import Repository


class V2DemoTests(unittest.TestCase):
    def test_demo_v2_waits_for_human_then_succeeds(self):
        with tempfile.TemporaryDirectory() as td:
            state=Path(td)/'state'
            out=io.StringIO()
            with redirect_stdout(out):
                code=main(['demo-v2','--state-dir',str(state)])
            self.assertEqual(code,0)
            self.assertEqual(json.loads(out.getvalue())['status'],'waiting_approval')
            out=io.StringIO()
            with redirect_stdout(out):
                code=main(['demo-v2','--state-dir',str(state),'--approve'])
            self.assertEqual(code,0)
            payload=json.loads(out.getvalue())
            self.assertEqual(payload['status'],'succeeded')
            repo=Repository(state/'ago.sqlite3')
            try:
                self.assertEqual(repo.get_run('demo-v2')['task_contract']['harness_mode'],'full')
                self.assertEqual(repo.list_memory_proposals('demo-v2')[0]['status'],'pending')
                self.assertGreaterEqual(len(repo.list_artifacts('demo-v2')),2)
            finally: repo.close()

    def test_run_uses_embedded_task_contract(self):
        with tempfile.TemporaryDirectory() as td:
            graph=Path(td)/'g.json'
            graph.write_text(json.dumps({'id':'g','task_contract':{'objective':'embedded','harness_mode':'full'},'nodes':[{'id':'m','kind':'merge','transitions':{'success':'END_SUCCESS'}}]}))
            out=io.StringIO()
            with redirect_stdout(out):
                self.assertEqual(main(['run',str(graph),'--goal','fallback','--run-id','r','--state-dir',str(Path(td)/'state')]),0)
            repo=Repository(Path(td)/'state'/'ago.sqlite3')
            try: self.assertEqual(repo.get_run('r')['task_contract']['objective'],'embedded')
            finally: repo.close()

if __name__=='__main__': unittest.main()

class V2VerificationScriptTests(unittest.TestCase):
    def test_verify_v2_script_reports_deterministic_pass(self):
        import subprocess, sys
        proc=subprocess.run([sys.executable,'scripts/verify_v2.py'],cwd=Path(__file__).resolve().parents[1],text=True,capture_output=True)
        self.assertEqual(proc.returncode,0,proc.stdout+proc.stderr)
        payload=json.loads(proc.stdout.strip().splitlines()[-1])
        self.assertEqual(payload['v2_demo'],'PASS')
        self.assertEqual(payload['digest_a'],payload['digest_b'])
        self.assertGreaterEqual(payload['artifacts'],2)
        self.assertEqual(payload['memory_status'],'pending')
