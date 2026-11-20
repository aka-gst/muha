import unittest
from eie.contracts import EvidencePack, Verdict
from eie.engine import validate_pack
class TestPackValidation(unittest.TestCase):
    def test_rejects_supported_without_provenance(self):
        p=EvidencePack('x','light',(),('c',),(Verdict('c','supported',.9,(),0,0),),(),(),0,0,False)
        self.assertIn('supported_without_evidence',validate_pack(p))
    def test_accepts_abstain_without_provenance(self):
        p=EvidencePack('x','audited',(),('c',),(Verdict('c','abstain',0,('x',),0,0),),(),('x',),0,0,True)
        self.assertEqual(validate_pack(p),())
