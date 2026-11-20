import tempfile
import unittest
from pathlib import Path

from ago.capabilities import CapabilityDenied, ToolGateway
from ago.contract import TaskContract
from ago.graph import GraphSpec
from ago.provider import DeterministicFakeProvider
from ago.repository import Repository
from ago.scheduler import Scheduler


class CapabilityTests(unittest.TestCase):
    def test_gateway_enforces_contract_and_node_grants(self):
        with tempfile.TemporaryDirectory() as td:
            contract=TaskContract.from_dict({'objective':'x','allowed_capabilities':['read_file']})
            gw=ToolGateway(Path(td),contract,{'n':['read_file']})
            Path(td,'a.txt').write_text('hi')
            self.assertEqual(gw.read_text('n','a.txt'),'hi')
            with self.assertRaises(CapabilityDenied): gw.write_text('n','b.txt','x')

    def test_gateway_rejects_workspace_escape(self):
        with tempfile.TemporaryDirectory() as td:
            contract=TaskContract.from_dict({'objective':'x','allowed_capabilities':['read_file']})
            gw=ToolGateway(Path(td),contract,{'n':['read_file']})
            with self.assertRaises(CapabilityDenied): gw.read_text('n','../secret.txt')

    def test_tool_write_then_read_nodes(self):
        with tempfile.TemporaryDirectory() as td:
            graph=GraphSpec.from_dict({'id':'g','nodes':[
                {'id':'w','kind':'tool','input':{'capability':'write_file','path':'x.txt','text':'hello'},'config':{'capabilities':['write_file']},'transitions':{}},
                {'id':'r','kind':'tool','depends_on':['w'],'input':{'capability':'read_file','path':'x.txt'},'config':{'capabilities':['read_file']},'transitions':{'success':'END_SUCCESS'}}
            ]})
            contract=TaskContract.from_dict({'objective':'x','allowed_capabilities':['read_file','write_file'],'authority':'workspace_write'})
            repo=Repository(Path(td)/'db.sqlite3')
            try:
                result=Scheduler(graph,repo,DeterministicFakeProvider([]),state_dir=td).run('r1','x',contract=contract)
                self.assertEqual(result.status,'succeeded')
                self.assertEqual(result.outputs['r']['text'],'hello')
            finally: repo.close()

    def test_command_requires_run_command_capability_when_contract_explicit(self):
        with tempfile.TemporaryDirectory() as td:
            graph=GraphSpec.from_dict({'id':'g','policy':{'allow_commands':True,'command_allowlist':['python']},'nodes':[
                {'id':'c','kind':'command','input':{'argv':['python','-c','print(1)']},'transitions':{'success':'END_SUCCESS','failure':'END_FAILURE'}}
            ]})
            contract=TaskContract.from_dict({'objective':'x','allowed_capabilities':[]})
            repo=Repository(Path(td)/'db.sqlite3')
            try:
                result=Scheduler(graph,repo,DeterministicFakeProvider([]),state_dir=td).run('r2','x',contract=contract)
                self.assertEqual(result.status,'failed')
                self.assertEqual(result.outputs['c']['error'],'capability_denied')
            finally: repo.close()


if __name__=='__main__': unittest.main()
