import tempfile
import threading
import time
import unittest
from pathlib import Path

from ago.graph import GraphSpec
from ago.provider import DeterministicFakeProvider, ModelResponse
from ago.repository import Repository
from ago.scheduler import Scheduler


class SlowProvider:
    def __init__(self):
        self.lock=threading.Lock(); self.active=0; self.max_active=0
    def complete(self, request):
        with self.lock:
            self.active+=1; self.max_active=max(self.max_active,self.active)
        time.sleep(0.08)
        with self.lock: self.active-=1
        return ModelResponse(text=request.prompt,model='slow')


class ParallelTests(unittest.TestCase):
    def graph(self):
        return GraphSpec.from_dict({'id':'g','policy':{'max_steps':10,'max_parallel':2},'nodes':[
            {'id':'a','kind':'model','depends_on':[],'input':{'prompt':'A'},'transitions':{},'max_runs':1},
            {'id':'b','kind':'model','depends_on':[],'input':{'prompt':'B'},'transitions':{},'max_runs':1},
            {'id':'m','kind':'merge','depends_on':['a','b'],'input':{},'transitions':{'success':'END_SUCCESS'},'max_runs':1}
        ]})

    def test_independent_model_nodes_overlap_and_commit_deterministically(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3'); self.addCleanup(repo.close)
            p=SlowProvider(); r=Scheduler(self.graph(),repo,p,state_dir=Path(td)).run('r','goal')
            self.assertEqual(r.status,'succeeded'); self.assertGreaterEqual(p.max_active,2)
            node_events=[e['payload']['node_id'] for e in repo.list_events('r') if e['type']=='node.succeeded']
            self.assertEqual(node_events[:2],['a','b'])

    def test_fake_provider_script_assignment_is_stable_under_parallel_dispatch(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3'); self.addCleanup(repo.close)
            p=DeterministicFakeProvider([{'text':'A'},{'text':'B'}])
            r=Scheduler(self.graph(),repo,p,state_dir=Path(td)).run('r','goal')
            self.assertEqual(r.outputs['a']['text'],'A'); self.assertEqual(r.outputs['b']['text'],'B')

if __name__=='__main__': unittest.main()
