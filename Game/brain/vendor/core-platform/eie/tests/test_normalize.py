import unittest
from eie.normalize import canonicalize_url, normalize_entity, stable_id

class TestNormalize(unittest.TestCase):
    def test_url_tracking_removed(self):
        self.assertEqual(canonicalize_url('https://www.Example.com/a/?utm_source=x&b=2'), 'https://example.com/a?b=2')
    def test_entity_normalization(self):
        self.assertEqual(normalize_entity('  GPT-6   Astra! '),'gpt-6 astra')
    def test_stable_id(self):
        self.assertEqual(stable_id('x','A','B'), stable_id('x','a','b'))
