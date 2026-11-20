import json,tempfile,unittest
from pathlib import Path
from ago.cli import main

class CliTests(unittest.TestCase):
 def test_validate_good_and_bad(self):
  with tempfile.TemporaryDirectory() as td:
   good=Path(td)/'g.json'; good.write_text(json.dumps({'id':'g','nodes':[{'id':'x','kind':'merge','depends_on':[],'input':{},'transitions':{'success':'END_SUCCESS'},'max_runs':1}]}))
   self.assertEqual(main(['validate',str(good)]),0)
   bad=Path(td)/'bad.json'; bad.write_text('{}')
   self.assertNotEqual(main(['validate',str(bad)]),0)
if __name__=='__main__': unittest.main()

class CliLintTests(unittest.TestCase):
 def test_lint_command_returns_findings_without_blocking(self):
  from contextlib import redirect_stdout
  import io
  with tempfile.TemporaryDirectory() as td:
   g=Path(td)/'g.json'; g.write_text(json.dumps({'id':'g','nodes':[{'id':'m','kind':'model','transitions':{'success':'END_SUCCESS'}}]}))
   buf=io.StringIO()
   with redirect_stdout(buf):
    code=main(['lint',str(g)])
   self.assertEqual(code,0)
   payload=json.loads(buf.getvalue())
   self.assertTrue(any(x['code']=='MISSING_EVIDENCE_GATE' for x in payload['findings']))
