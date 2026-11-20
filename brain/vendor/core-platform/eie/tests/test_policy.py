import unittest
from eie.policy import action_allowed,FORBIDDEN_EXTERNAL_ACTIONS
class TestPolicy(unittest.TestCase):
    def test_read_only_allowed(self): self.assertTrue(action_allowed('read_web'))
    def test_external_mutation_denied(self):
        for a in FORBIDDEN_EXTERNAL_ACTIONS: self.assertFalse(action_allowed(a))
