import tempfile,unittest,os
from eie.store import EIEStore
from eie.contracts import SourceRecord
from eie.claims import make_claim
from eie.replay import semantic_digest
class TestReplay(unittest.TestCase):
    def test_digest_stable_logically(self):
        vals=[]
        for _ in range(2):
            with tempfile.TemporaryDirectory() as d:
                s=EIEStore(os.path.join(d,'x.db')); src=SourceRecord('s','u','u','web','p','t','x'); s.put_source(src); s.put_claim(make_claim('s','a','b','c')); vals.append(semantic_digest(s)); s.close()
        self.assertEqual(vals[0],vals[1])
