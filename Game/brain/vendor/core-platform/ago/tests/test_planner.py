import unittest

from ago.graph import GraphPolicy, GraphValidationError
from ago.planner import validate_child_graph


class PlannerValidationTests(unittest.TestCase):
    def test_rejects_child_commands_when_parent_disallows(self):
        parent=GraphPolicy(max_steps=50,allow_commands=False)
        child={"id":"c","policy":{"max_steps":10,"allow_commands":True},"nodes":[
            {"id":"x","kind":"command","depends_on":[],"input":{"argv":["python","-V"]},"transitions":{"success":"END_SUCCESS"},"max_runs":1}
        ]}
        with self.assertRaises(GraphValidationError): validate_child_graph(parent,child)

    def test_rejects_child_budget_larger_than_parent(self):
        parent=GraphPolicy(max_steps=10,max_model_calls=2,max_estimated_cost_usd=1)
        child={"id":"c","policy":{"max_steps":11,"max_model_calls":3,"max_estimated_cost_usd":2},"nodes":[
            {"id":"x","kind":"merge","depends_on":[],"input":{},"transitions":{"success":"END_SUCCESS"},"max_runs":1}
        ]}
        with self.assertRaises(GraphValidationError): validate_child_graph(parent,child)

    def test_rejects_unbounded_child_cycle(self):
        parent=GraphPolicy(max_steps=50)
        child={"id":"c","policy":{"max_steps":20},"nodes":[
            {"id":"a","kind":"merge","depends_on":[],"input":{},"transitions":{"success":"b"},"max_runs":0},
            {"id":"b","kind":"merge","depends_on":[],"input":{},"transitions":{"success":"a","failure":"END_FAILURE"},"max_runs":1}
        ]}
        with self.assertRaises(GraphValidationError): validate_child_graph(parent,child)

    def test_accepts_stricter_child(self):
        parent=GraphPolicy(max_steps=50,max_model_calls=10,max_estimated_cost_usd=5)
        child={"id":"c","policy":{"max_steps":5,"max_model_calls":2,"max_estimated_cost_usd":1},"nodes":[
            {"id":"x","kind":"merge","depends_on":[],"input":{},"transitions":{"success":"END_SUCCESS"},"max_runs":1}
        ]}
        g=validate_child_graph(parent,child)
        self.assertEqual(g.id,'c')

if __name__=='__main__': unittest.main()
