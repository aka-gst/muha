import tempfile,unittest,os
from pathlib import Path
from eie.cli import run_demo,main
class TestCLI(unittest.TestCase):
    def test_demo(self):
        with tempfile.TemporaryDirectory() as d:
            r=run_demo(os.path.join(d,'x.db'),'examples/demo_corpus.json')
            self.assertEqual(r['status'],'ok'); self.assertTrue(r['provenance_complete']); self.assertGreater(r['events'],0)
    def test_main_digest(self):
        with tempfile.TemporaryDirectory() as d:
            db=os.path.join(d,'x.db'); run_demo(db,'examples/demo_corpus.json'); r=main(['digest','--db',db]); self.assertIn('digest',r)

class TestFoundrySignalCLI(unittest.TestCase):
    def test_signal_command(self):
        with tempfile.TemporaryDirectory() as d:
            db=os.path.join(d,'x.db'); run_demo(db,'examples/demo_corpus.json')
            r=main(['foundry-signal','--db',db,'--topic','agents sdk','--risk','.5'])
            self.assertEqual(r['schema'],'eie.foundry-signal.v1')
            self.assertTrue(r['requires_review'])
