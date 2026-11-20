import contextlib,io,json,tempfile,unittest
from ago.cli import main

class DemoTests(unittest.TestCase):
 def test_demo_requires_explicit_approval_flag_for_terminal_success(self):
  with tempfile.TemporaryDirectory() as td:
   out=io.StringIO()
   with contextlib.redirect_stdout(out): code=main(['demo','--state-dir',td])
   self.assertEqual(code,0); self.assertEqual(json.loads(out.getvalue())['status'],'waiting_approval')
  with tempfile.TemporaryDirectory() as td:
   out=io.StringIO()
   with contextlib.redirect_stdout(out): code=main(['demo','--state-dir',td,'--approve'])
   self.assertEqual(code,0); data=json.loads(out.getvalue()); self.assertEqual(data['status'],'succeeded'); self.assertEqual(data['run_counts']['verify'],2)

if __name__=='__main__': unittest.main()
