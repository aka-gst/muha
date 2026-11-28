import tempfile,unittest,os
from eie.store import EIEStore
from eie.contracts import SourceRecord
from eie.claims import make_claim
class TestStore(unittest.TestCase):
    def test_roundtrip(self):
        with tempfile.TemporaryDirectory() as d:
            s=EIEStore(os.path.join(d,'x.db'))
            src=SourceRecord('s','u','u','web','p','t','x'); s.put_source(src)
            c=make_claim('s','a','b','c'); s.put_claim(c)
            self.assertEqual(s.get_source('s').title,'t')
            self.assertEqual(s.get_claim(c.id).subject,'a')
            s.close()
