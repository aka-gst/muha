import os,tempfile,unittest
from eie.cli import run_demo
class TestDeterminism(unittest.TestCase):
    def test_demo_digest_is_exactly_repeatable(self):
        with tempfile.TemporaryDirectory() as d:
            a=run_demo(os.path.join(d,'a.db'),'examples/demo_corpus.json')['digest']
            b=run_demo(os.path.join(d,'b.db'),'examples/demo_corpus.json')['digest']
            self.assertEqual(a,b)
