import unittest
from eie.contracts import SourceRecord
from eie.claims import make_claim
from eie.verify import link_evidence, verdict_for_claim

S=SourceRecord('s','https://x','https://x','official','x','t','evidence',authority=.9,primary=1,independence=.8,completeness=.9)
class TestVerify(unittest.TestCase):
    def test_exact_support(self):
        a=make_claim('a','sdk','limit','100',value=100,unit='sessions')
        b=make_claim('s','sdk','limit','100',value=100,unit='sessions')
        e=link_evidence(a,b,S,now='2026-09-10T00:00:00Z')
        self.assertEqual(e.relation,'supports')
        self.assertEqual(verdict_for_claim(a,[e]).label,'supported')
    def test_numeric_mismatch_is_contradiction(self):
        a=make_claim('a','sdk','limit','100',value=100,unit='sessions')
        b=make_claim('s','sdk','limit','1000',value=1000,unit='sessions')
        self.assertEqual(link_evidence(a,b,S).relation,'contradicts')
    def test_polarity_mismatch(self):
        a=make_claim('a','sdk','sandbox','available',polarity=1)
        b=make_claim('s','sdk','sandbox','available',polarity=-1)
        self.assertEqual(link_evidence(a,b,S).relation,'contradicts')
    def test_unit_mismatch_abstains(self):
        a=make_claim('a','sdk','latency','10',value=10,unit='ms')
        b=make_claim('s','sdk','latency','10',value=10,unit='s')
        e=link_evidence(a,b,S)
        self.assertEqual(e.relation,'mentions')
        self.assertEqual(verdict_for_claim(a,[e]).label,'abstain')
    def test_mixed(self):
        a=make_claim('a','sdk','sandbox','available')
        b=make_claim('b','sdk','sandbox','available')
        c=make_claim('c','sdk','sandbox','available',polarity=-1)
        e1=link_evidence(a,b,S); e2=link_evidence(a,c,S)
        self.assertEqual(verdict_for_claim(a,[e1,e2]).label,'mixed')
