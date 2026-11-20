import json
import sys
import tempfile
import unittest
from pathlib import Path

from ago.graph import GraphSpec
from ago.provider import DeterministicFakeProvider
from ago.repository import Repository
from ago.scheduler import Scheduler


class RuntimeIntegrationTests(unittest.TestCase):
    def test_model_call_and_materialized_artifact_are_persisted(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3'); self.addCleanup(repo.close)
            graph=GraphSpec.from_dict({'id':'g','policy':{'max_steps':5},'nodes':[
                {'id':'write','kind':'model','depends_on':[],'input':{'prompt':'x'},'config':{'artifact_name':'answer.txt'},'transitions':{'success':'END_SUCCESS'},'max_runs':1}
            ]})
            p=DeterministicFakeProvider([{'text':'hello','model':'fake','input_tokens':3,'output_tokens':2,'estimated_cost_usd':0.01}])
            r=Scheduler(graph,repo,p,state_dir=Path(td)).run('r','goal')
            self.assertEqual(r.status,'succeeded')
            calls=repo.list_provider_calls('r')
            self.assertEqual(len(calls),1); self.assertEqual(calls[0]['input_tokens'],3)
            artifacts=repo.list_artifacts('r')
            self.assertEqual(len(artifacts),1); self.assertEqual(artifacts[0]['logical_name'],'answer.txt')
            self.assertEqual(Path(artifacts[0]['path']).read_text(),'hello')

    def test_command_node_runs_only_allowlisted_argv(self):
        exe=Path(sys.executable).name
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3'); self.addCleanup(repo.close)
            graph=GraphSpec.from_dict({'id':'g','policy':{'max_steps':5,'allow_commands':True,'command_allowlist':[exe]},'nodes':[
                {'id':'cmd','kind':'command','depends_on':[],'input':{'argv':[sys.executable,'-c','print("OK")']},'transitions':{'success':'END_SUCCESS','failure':'END_FAILURE'},'max_runs':1}
            ]})
            r=Scheduler(graph,repo,DeterministicFakeProvider([]),state_dir=Path(td)).run('r','goal')
            self.assertEqual(r.status,'succeeded')
            self.assertEqual(r.outputs['cmd']['stdout'].strip(),'OK')

    def test_check_can_verify_materialized_run_artifacts(self):
        import tempfile
        from pathlib import Path
        from ago.graph import GraphSpec
        from ago.repository import Repository
        from ago.provider import DeterministicFakeProvider
        from ago.scheduler import Scheduler
        with tempfile.TemporaryDirectory() as td:
            graph=GraphSpec.from_dict({'id':'artifact-check','nodes':[
                {'id':'make','kind':'model','config':{'artifact_name':'answer.txt'},'transitions':{'success':'verify'}},
                {'id':'verify','kind':'check','input':{'type':'artifact_constraints','source':'run_artifacts','min_count':1},'depends_on':['make'],'transitions':{'success':'END_SUCCESS','failure':'END_FAILURE'}}
            ]})
            repo=Repository(Path(td)/'db.sqlite3')
            try:
                result=Scheduler(graph,repo,DeterministicFakeProvider([{'text':'artifact'}]),state_dir=td).run('r','goal')
                self.assertEqual(result.status,'succeeded')
                self.assertEqual(len(repo.list_artifacts('r')),1)
            finally: repo.close()


if __name__=='__main__': unittest.main()

class CheckPathSafetyTests(unittest.TestCase):
    def test_scheduler_check_cannot_read_file_outside_run_workspace(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            secret=root/'outside.txt'; secret.write_text('secret')
            repo=Repository(root/'db.sqlite3'); self.addCleanup(repo.close)
            graph=GraphSpec.from_dict({'id':'path-safe','policy':{'max_steps':2},'nodes':[
                {'id':'check','kind':'check','input':{'type':'file_exists','path':str(secret)},'transitions':{'success':'END_SUCCESS','failure':'END_FAILURE'}}
            ]})
            result=Scheduler(graph,repo,DeterministicFakeProvider([]),state_dir=root/'state').run('safe','g')
            self.assertEqual(result.status,'failed')
            self.assertTrue(any('outside workspace' in x for x in result.outputs['check']['failures']))
