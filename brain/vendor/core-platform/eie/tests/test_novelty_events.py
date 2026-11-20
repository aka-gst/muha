import os,tempfile,unittest
from eie.contracts import SourceRecord
from eie.claims import make_claim
from eie.store import EIEStore
from eie.engine import EvidenceIntelligenceEngine
class TestNoveltyEvents(unittest.TestCase):
    def test_new_claim_emits_novelty_event(self):
        with tempfile.TemporaryDirectory() as d:
            st=EIEStore(os.path.join(d,'x.db')); en=EvidenceIntelligenceEngine(st)
            s=SourceRecord('a','u','u','web','p','t','x'); c=make_claim('a','sdk','new feature','yes')
            r=en.ingest([s],{'a':[c]},prior_claims=[])
            self.assertTrue(any(e.kind=='novelty' for e in r['events'])); st.close()
    def test_duplicate_prior_not_novel(self):
        with tempfile.TemporaryDirectory() as d:
            st=EIEStore(os.path.join(d,'x.db')); en=EvidenceIntelligenceEngine(st)
            s=SourceRecord('a','u','u','web','p','t','x'); prior=make_claim('z','sdk','new feature','yes'); c=make_claim('a','sdk','new feature','yes')
            r=en.ingest([s],{'a':[c]},prior_claims=[prior])
            self.assertFalse(any(e.kind=='novelty' for e in r['events'])); st.close()

    def test_reposts_create_one_novelty_event_per_fingerprint(self):
        with tempfile.TemporaryDirectory() as d:
            st=EIEStore(os.path.join(d,'x.db')); en=EvidenceIntelligenceEngine(st)
            a=SourceRecord('a','u1','u1','web','p1','t','x'); b=SourceRecord('b','u2','u2','web','p2','t','y')
            ca=make_claim('a','sdk','sandbox','yes'); cb=make_claim('b','sdk','sandbox','yes')
            r=en.ingest([a,b],{'a':[ca],'b':[cb]},prior_claims=[])
            self.assertEqual(sum(e.kind=='novelty' for e in r['events']),1); st.close()
