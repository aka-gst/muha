import unittest
from eie.contracts import EvidencePack,Verdict
from eie.export import pack_quality,to_foundry_signal
class TestExport(unittest.TestCase):
    def test_high_quality_pack(self):
        p=EvidencePack('sdk','full',('s1','s2'),('c1',),(Verdict('c1','supported',.9,(),2,0),),(),(),.8,1.0,True)
        self.assertGreater(pack_quality(p),.7)
        sig=to_foundry_signal(p)
        self.assertEqual(sig['schema'],'eie.foundry-signal.v1')
        self.assertFalse(sig['requires_review'])
    def test_incomplete_zero(self):
        p=EvidencePack('x','light',(),(),(),(),(),1,1,False)
        self.assertEqual(pack_quality(p),0)
