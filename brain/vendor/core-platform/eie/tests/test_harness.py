import unittest
from eie.harness import select_harness_mode
class TestHarness(unittest.TestCase):
    def test_light(self): self.assertEqual(select_harness_mode(risk=.1,ambiguity=.1,source_diversity=1,has_conflict=False),'light')
    def test_full(self): self.assertEqual(select_harness_mode(risk=.4,ambiguity=.1,source_diversity=1,has_conflict=False),'full')
    def test_audited_conflict(self): self.assertEqual(select_harness_mode(risk=.1,ambiguity=.1,source_diversity=1,has_conflict=True),'audited')
