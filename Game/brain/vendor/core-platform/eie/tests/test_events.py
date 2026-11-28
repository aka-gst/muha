import unittest
from eie.claims import make_claim
from eie.events import claims_conflict, detect_events

class TestEvents(unittest.TestCase):
    def test_value_conflict(self):
        a=make_claim('a','sdk','limit','100',value=100,unit='sessions')
        b=make_claim('b','sdk','limit','200',value=200,unit='sessions')
        self.assertTrue(claims_conflict(a,b))
        self.assertEqual(detect_events([a,b])[0].kind,'contradiction')
    def test_temporal_change(self):
        a=make_claim('a','sdk','limit','100',value=100,unit='sessions',observed_at='2026-09-01T00:00:00Z')
        b=make_claim('b','sdk','limit','200',value=200,unit='sessions',observed_at='2026-09-10T00:00:00Z')
        self.assertEqual(detect_events([a,b])[0].kind,'change')
    def test_unrelated_no_conflict(self):
        a=make_claim('a','sdk','limit','100')
        b=make_claim('b','sdk','sandbox','yes')
        self.assertFalse(claims_conflict(a,b))

class TestEventSemantics(unittest.TestCase):
    def test_polarity_disagreement_remains_contradiction_even_with_times(self):
        a=make_claim('a','sdk','sandbox','available',polarity=1,observed_at='2026-09-08T00:00:00Z')
        b=make_claim('b','sdk','sandbox','available',polarity=-1,observed_at='2026-09-09T00:00:00Z')
        self.assertEqual(detect_events([a,b])[0].kind,'contradiction')
