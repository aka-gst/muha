import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path

from ago.cli import main


class CliRuntimeTests(unittest.TestCase):
    def test_run_status_and_replay_with_fake_script(self):
        with tempfile.TemporaryDirectory() as td:
            graph=Path(td)/'g.json'; script=Path(td)/'script.json'; state=Path(td)/'state'
            graph.write_text(json.dumps({'id':'g','policy':{'max_steps':5},'nodes':[
                {'id':'m','kind':'model','depends_on':[],'input':{'prompt':'${goal}'},'transitions':{'success':'END_SUCCESS'},'max_runs':1}
            ]}))
            script.write_text(json.dumps([{'text':'hello'}]))
            out=io.StringIO()
            with contextlib.redirect_stdout(out):
                code=main(['run',str(graph),'--goal','test','--state-dir',str(state),'--fake-script',str(script),'--run-id','r1'])
            self.assertEqual(code,0)
            payload=json.loads(out.getvalue())
            self.assertEqual(payload['status'],'succeeded')
            out=io.StringIO()
            with contextlib.redirect_stdout(out): self.assertEqual(main(['status','r1','--state-dir',str(state)]),0)
            self.assertEqual(json.loads(out.getvalue())['id'],'r1')
            out=io.StringIO()
            with contextlib.redirect_stdout(out): self.assertEqual(main(['replay','r1','--state-dir',str(state)]),0)
            self.assertEqual(len(json.loads(out.getvalue())['digest']),64)

if __name__=='__main__': unittest.main()
