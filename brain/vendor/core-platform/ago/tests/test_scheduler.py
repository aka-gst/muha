import tempfile
import unittest
from pathlib import Path

from ago.graph import GraphSpec
from ago.provider import DeterministicFakeProvider
from ago.repository import Repository
from ago.scheduler import Scheduler


class SchedulerTests(unittest.TestCase):
    def make(self, graph_raw, script):
        tmp=tempfile.TemporaryDirectory()
        repo=Repository(Path(tmp.name)/'db.sqlite3')
        scheduler=Scheduler(GraphSpec.from_dict(graph_raw), repo, DeterministicFakeProvider(script), state_dir=Path(tmp.name))
        self.addCleanup(repo.close); self.addCleanup(tmp.cleanup)
        return scheduler, repo

    def test_straight_line_model_check_success(self):
        graph={"id":"g","policy":{"max_steps":10},"nodes":[
            {"id":"write","kind":"model","depends_on":[],"input":{"prompt":"say hello"},"transitions":{},"max_runs":1},
            {"id":"check","kind":"check","depends_on":["write"],"input":{"type":"contains","source_node":"write","patterns":["hello"]},"transitions":{"success":"END_SUCCESS","failure":"END_FAILURE"},"max_runs":1}
        ]}
        s,repo=self.make(graph,[{"text":"hello world"}])
        result=s.run('r1','goal')
        self.assertEqual(result.status,'succeeded')
        self.assertEqual(result.outputs['write']['text'],'hello world')

    def test_fan_out_fan_in_merge_is_deterministic(self):
        graph={"id":"g","policy":{"max_steps":10},"nodes":[
            {"id":"a","kind":"model","depends_on":[],"input":{"prompt":"a"},"transitions":{},"max_runs":1},
            {"id":"b","kind":"model","depends_on":[],"input":{"prompt":"b"},"transitions":{},"max_runs":1},
            {"id":"m","kind":"merge","depends_on":["a","b"],"input":{},"transitions":{"success":"END_SUCCESS"},"max_runs":1}
        ]}
        s,_=self.make(graph,[{"text":"A"},{"text":"B"}])
        r=s.run('r1','goal')
        self.assertEqual(r.status,'succeeded')
        self.assertEqual(list(r.outputs['m']['merged']), ['a','b'])
        self.assertEqual(r.outputs['m']['merged']['a']['text'],'A')

    def test_failed_check_can_end_failure(self):
        graph={"id":"g","policy":{"max_steps":10},"nodes":[
            {"id":"w","kind":"model","depends_on":[],"input":{"prompt":"x"},"transitions":{},"max_runs":1},
            {"id":"c","kind":"check","depends_on":["w"],"input":{"type":"contains","source_node":"w","patterns":["ok"]},"transitions":{"failure":"END_FAILURE","success":"END_SUCCESS"},"max_runs":1}
        ]}
        s,_=self.make(graph,[{"text":"bad"}])
        self.assertEqual(s.run('r1','goal').status,'failed')

    def test_repair_loop_is_bounded_and_can_recover(self):
        graph={"id":"g","policy":{"max_steps":10},"nodes":[
            {"id":"draft","kind":"model","depends_on":[],"input":{"prompt":"draft"},"transitions":{},"max_runs":1},
            {"id":"check","kind":"check","depends_on":["draft"],"input":{"type":"contains","source_node":"current_text","patterns":["PASS"]},"transitions":{"failure":"repair","success":"END_SUCCESS"},"max_runs":2},
            {"id":"repair","kind":"model","depends_on":[],"input":{"prompt":"repair"},"transitions":{"success":"check"},"max_runs":1}
        ]}
        s,_=self.make(graph,[{"text":"not yet"},{"text":"now PASS"}])
        r=s.run('r1','goal')
        self.assertEqual(r.status,'succeeded')
        self.assertEqual(r.run_counts['check'],2)

if __name__=='__main__': unittest.main()
