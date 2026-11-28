import tempfile, unittest
from pathlib import Path
from ago.graph import GraphSpec
from ago.provider import DeterministicFakeProvider
from ago.repository import Repository
from ago.scheduler import Scheduler

class PlannerNodeTests(unittest.TestCase):
 def test_planner_returns_validated_child(self):
  with tempfile.TemporaryDirectory() as td:
   repo=Repository(Path(td)/'db.sqlite3'); self.addCleanup(repo.close)
   parent=GraphSpec.from_dict({'id':'p','policy':{'max_steps':20,'max_model_calls':5},'nodes':[{'id':'plan','kind':'planner','depends_on':[],'input':{'prompt':'plan ${goal}'},'transitions':{'success':'END_SUCCESS','failure':'END_FAILURE'},'max_runs':1}]})
   child={'id':'c','policy':{'max_steps':5,'max_model_calls':2},'nodes':[{'id':'x','kind':'merge','depends_on':[],'input':{},'transitions':{'success':'END_SUCCESS'},'max_runs':1}]}
   p=DeterministicFakeProvider([{'text':'','json':child}])
   r=Scheduler(parent,repo,p,state_dir=Path(td)).run('r','goal')
   self.assertEqual(r.status,'succeeded'); self.assertEqual(r.outputs['plan']['child_graph']['id'],'c')
if __name__=='__main__': unittest.main()

class PlannerRequestTests(unittest.TestCase):
 def test_planner_requests_structured_json(self):
  from ago.provider import ModelResponse
  class Capture:
   def __init__(self, child): self.child=child; self.request=None
   def complete(self, request):
    self.request=request
    return ModelResponse(text='', parsed_json=self.child, model='capture')
  with tempfile.TemporaryDirectory() as td:
   repo=Repository(Path(td)/'db.sqlite3'); self.addCleanup(repo.close)
   parent=GraphSpec.from_dict({'id':'p','nodes':[{'id':'plan','kind':'planner','input':{'prompt':'plan'},'transitions':{'success':'END_SUCCESS','failure':'END_FAILURE'}}]})
   child={'id':'c','nodes':[{'id':'x','kind':'merge','transitions':{'success':'END_SUCCESS'}}]}
   provider=Capture(child)
   Scheduler(parent,repo,provider,state_dir=td).run('r','goal')
   self.assertIsInstance(provider.request.json_schema, dict)
   self.assertEqual(provider.request.json_schema.get('type'),'object')
