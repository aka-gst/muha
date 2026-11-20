import unittest
from eie.contracts import SourceRecord
from eie.claims import conservative_sentence_claims, extract_structured_claims
class TestClaims(unittest.TestCase):
    def test_conservative_pipe_format(self):
        s=SourceRecord('s','u','u','web','p','t','SDK | latency | 25 ms\nnot a claim')
        rows=conservative_sentence_claims(s)
        self.assertEqual(len(rows),1); self.assertEqual(rows[0].value,25); self.assertEqual(rows[0].unit,'ms')
    def test_structured_preserves_time(self):
        s=SourceRecord('s','u','u','web','p','t','x',published_at='2026-09-10T00:00:00Z')
        c=extract_structured_claims(s,[{'subject':'a','predicate':'b','object':'c'}])[0]
        self.assertEqual(c.observed_at,'2026-09-10T00:00:00Z')
