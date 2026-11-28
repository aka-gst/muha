import unittest
from eie.contracts import clamp01
class TestContracts(unittest.TestCase):
    def test_clamp(self): self.assertEqual((clamp01(-2),clamp01(.5),clamp01(2)),(0,.5,1))
