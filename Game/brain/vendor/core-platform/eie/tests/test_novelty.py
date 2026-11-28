import unittest
from eie.claims import make_claim
from eie.novelty import novelty_score

class TestNovelty(unittest.TestCase):
    def test_duplicate_zero(self):
        a=make_claim('a','sdk','limit','100',value=100)
        b=make_claim('a','sdk','limit','100',value=100)
        self.assertEqual(novelty_score([b],[a]),0)
    def test_new_key_high(self):
        a=make_claim('a','sdk','limit','100')
        b=make_claim('b','sdk','sandbox','yes')
        self.assertEqual(novelty_score([b],[a]),1)
    def test_changed_value_material(self):
        a=make_claim('a','sdk','limit','100',value=100)
        b=make_claim('b','sdk','limit','200',value=200)
        self.assertEqual(novelty_score([b],[a]),.7)
