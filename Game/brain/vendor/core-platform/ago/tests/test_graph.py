import unittest

from ago.graph import GraphSpec, GraphValidationError


class GraphValidationTests(unittest.TestCase):
    def test_accepts_simple_terminal_graph(self):
        graph = GraphSpec.from_dict({
            "id": "demo",
            "policy": {"max_steps": 10},
            "nodes": [
                {"id": "start", "kind": "merge", "depends_on": [], "input": {},
                 "transitions": {"success": "END_SUCCESS"}, "max_runs": 1}
            ],
        })
        self.assertEqual(graph.id, "demo")
        self.assertEqual(graph.policy.max_steps, 10)

    def test_rejects_duplicate_node_ids(self):
        with self.assertRaises(GraphValidationError):
            GraphSpec.from_dict({
                "id": "bad", "policy": {"max_steps": 10},
                "nodes": [
                    {"id":"x","kind":"merge","depends_on":[],"input":{},"transitions":{"success":"END_SUCCESS"},"max_runs":1},
                    {"id":"x","kind":"merge","depends_on":[],"input":{},"transitions":{"success":"END_SUCCESS"},"max_runs":1},
                ],
            })

    def test_rejects_unknown_dependency_and_transition_target(self):
        base = {"id":"bad","policy":{"max_steps":10},"nodes":[
            {"id":"x","kind":"merge","depends_on":["missing"],"input":{},"transitions":{"success":"also_missing"},"max_runs":1}
        ]}
        with self.assertRaises(GraphValidationError):
            GraphSpec.from_dict(base)

    def test_rejects_unbounded_cycle(self):
        with self.assertRaises(GraphValidationError):
            GraphSpec.from_dict({
                "id":"cycle","policy":{"max_steps":20},"nodes":[
                    {"id":"a","kind":"merge","depends_on":[],"input":{},"transitions":{"success":"b"},"max_runs":0},
                    {"id":"b","kind":"merge","depends_on":[],"input":{},"transitions":{"success":"a"},"max_runs":2},
                ]
            })

    def test_rejects_graph_without_reachable_terminal(self):
        with self.assertRaises(GraphValidationError):
            GraphSpec.from_dict({
                "id":"no_end","policy":{"max_steps":20},"nodes":[
                    {"id":"a","kind":"merge","depends_on":[],"input":{},"transitions":{"success":"b"},"max_runs":1},
                    {"id":"b","kind":"merge","depends_on":[],"input":{},"transitions":{"success":"a"},"max_runs":1},
                ]
            })

    def test_rejects_commands_when_policy_disables_them(self):
        with self.assertRaises(GraphValidationError):
            GraphSpec.from_dict({
                "id":"cmd","policy":{"max_steps":10,"allow_commands":False},"nodes":[
                    {"id":"x","kind":"command","depends_on":[],"input":{"argv":["python","-V"]},"transitions":{"success":"END_SUCCESS"},"max_runs":1}
                ]
            })

if __name__ == '__main__':
    unittest.main()
