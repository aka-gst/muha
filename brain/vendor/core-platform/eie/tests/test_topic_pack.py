import os,tempfile,unittest
from eie.contracts import SourceRecord
from eie.claims import make_claim
from eie.store import EIEStore
from eie.engine import EvidenceIntelligenceEngine
class TestTopicPack(unittest.TestCase):
    def test_topic_filters_claims(self):
        with tempfile.TemporaryDirectory() as d:
            st=EIEStore(os.path.join(d,'x.db')); en=EvidenceIntelligenceEngine(st)
            s1=SourceRecord('a','u1','u1','web','p1','sdk','x'); s2=SourceRecord('b','u2','u2','web','p2','market','y')
            c1=make_claim('a','agents sdk','sandbox support','available'); c2=make_claim('b','video market','growth','fast')
            en.ingest([s1,s2],{'a':[c1],'b':[c2]})
            p=en.pack('agents sdk')
            self.assertEqual(p.claim_ids,(c1.id,)); st.close()
