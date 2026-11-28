import os,tempfile,unittest
from eie.contracts import SourceRecord
from eie.claims import make_claim
from eie.store import EIEStore
from eie.engine import EvidenceIntelligenceEngine
class TestEngine(unittest.TestCase):
    def _source(self,i,pub,text): return SourceRecord(i,'https://'+i,'https://'+i,'web',pub,'t',text,authority=.8,primary=.8,independence=.8,completeness=.8)
    def test_end_to_end_and_provenance(self):
        with tempfile.TemporaryDirectory() as d:
            st=EIEStore(os.path.join(d,'x.db')); en=EvidenceIntelligenceEngine(st)
            a=self._source('a','p1','x'); b=self._source('b','p2','y')
            ca=make_claim('a','sdk','sandbox','yes'); cb=make_claim('b','sdk','sandbox','yes')
            en.ingest([a,b],{'a':[ca],'b':[cb]})
            pack=en.pack('sdk')
            self.assertTrue(pack.provenance_complete)
            self.assertEqual({v.label for v in pack.verdicts},{'supported'})
            self.assertGreater(pack.source_diversity,.9); st.close()
    def test_conflict_selects_audited(self):
        with tempfile.TemporaryDirectory() as d:
            st=EIEStore(os.path.join(d,'x.db')); en=EvidenceIntelligenceEngine(st)
            a=self._source('a','p1','x'); b=self._source('b','p2','y')
            ca=make_claim('a','sdk','limit','100',value=100); cb=make_claim('b','sdk','limit','200',value=200)
            en.ingest([a,b],{'a':[ca],'b':[cb]}); self.assertEqual(en.pack('sdk').harness_mode,'audited'); st.close()
