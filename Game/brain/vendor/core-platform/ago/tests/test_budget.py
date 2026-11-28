import unittest
from types import SimpleNamespace

from ago.budget import BudgetExceeded, BudgetTracker
from ago.graph import GraphPolicy


class BudgetTests(unittest.TestCase):
    def test_reserves_model_call_before_dispatch(self):
        b=BudgetTracker(GraphPolicy(max_model_calls=1,max_steps=10))
        b.before_model_call()
        with self.assertRaises(BudgetExceeded) as ctx:
            b.before_model_call()
        self.assertEqual(ctx.exception.dimension,'model_calls')

    def test_post_response_enforces_tokens_and_cost(self):
        p=GraphPolicy(max_steps=10,max_model_calls=5,max_input_tokens=10,max_output_tokens=10,max_estimated_cost_usd=1.0)
        b=BudgetTracker(p)
        b.before_model_call()
        b.after_model_response(SimpleNamespace(input_tokens=7,output_tokens=4,estimated_cost_usd=0.5))
        b.before_model_call()
        with self.assertRaises(BudgetExceeded) as ctx:
            b.after_model_response(SimpleNamespace(input_tokens=4,output_tokens=1,estimated_cost_usd=0.1))
        self.assertEqual(ctx.exception.dimension,'input_tokens')

    def test_snapshot_round_trip(self):
        b=BudgetTracker(GraphPolicy(max_steps=10))
        b.before_model_call(); b.after_model_response(SimpleNamespace(input_tokens=2,output_tokens=3,estimated_cost_usd=0.2))
        snap=b.snapshot()
        b2=BudgetTracker(GraphPolicy(max_steps=10), initial=snap)
        self.assertEqual(b2.snapshot(), snap)

if __name__=='__main__': unittest.main()
