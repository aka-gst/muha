import tempfile, unittest
from pathlib import Path
from ago.graph import GraphSpec
from ago.provider import DeterministicFakeProvider
from ago.repository import Repository
from ago.scheduler import Scheduler
from ago.replay import replay_run, run_digest

class ReplayTests(unittest.TestCase):
 def test_replay_uses_recorded_outputs_not_provider(self):
  with tempfile.TemporaryDirectory() as td:
   repo=Repository(Path(td)/'db.sqlite3'); self.addCleanup(repo.close)
   graph=GraphSpec.from_dict({'id':'g','policy':{'max_steps':5},'nodes':[{'id':'a','kind':'model','depends_on':[],'input':{'prompt':'x'},'transitions':{'success':'END_SUCCESS'},'max_runs':1}]})
   p=DeterministicFakeProvider([{'text':'hello','input_tokens':2}])
   first=Scheduler(graph,repo,p,state_dir=Path(td)).run('r','goal')
   replay=replay_run(repo,'r')
   self.assertEqual(replay['status'],first.status)
   self.assertEqual(replay['outputs']['a']['text'],'hello')
   self.assertEqual(run_digest(repo,'r'),run_digest(repo,'r'))

if __name__=='__main__': unittest.main()
