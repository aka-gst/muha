import tempfile
import unittest
from pathlib import Path

from ago.contract import TaskContract
from ago.evidence import requirement_satisfied
from ago.graph import GraphSpec
from ago.provider import DeterministicFakeProvider
from ago.repository import Repository
from ago.scheduler import Scheduler


class EvidenceGateTests(unittest.TestCase):
    def test_structured_transition_requires_artifact(self):
        graph = GraphSpec.from_dict({
            'id':'g',
            'nodes':[
                {'id':'make','kind':'model','input':{'prompt':'x'},
                 'config':{'artifact_name':'answer.txt'},
                 'transitions':{'success':{'target':'END_SUCCESS','requires':[{'type':'artifact_from','node':'make'}]}}}
            ]
        })
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'state.db')
            try:
                result=Scheduler(graph,repo,DeterministicFakeProvider([{'text':'ok'}]),state_dir=td).run('r','goal')
                self.assertEqual(result.status,'succeeded')
                events=[e['type'] for e in repo.list_events('r')]
                self.assertNotIn('run.evidence_gate_failed',events)
            finally: repo.close()

    def test_missing_transition_evidence_fails_closed(self):
        graph = GraphSpec.from_dict({
            'id':'g',
            'nodes':[
                {'id':'m','kind':'model','input':{'prompt':'x'},
                 'transitions':{'success':{'target':'END_SUCCESS','requires':[{'type':'artifact_from','node':'m'}]}}}
            ]
        })
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'state.db')
            try:
                result=Scheduler(graph,repo,DeterministicFakeProvider([{'text':'ok'}]),state_dir=td).run('r','goal')
                self.assertEqual(result.status,'failed')
                failed=[e for e in repo.list_events('r') if e['type']=='run.evidence_gate_failed']
                self.assertEqual(len(failed),1)
                self.assertEqual(failed[0]['payload']['requirements'][0]['type'],'artifact_from')
            finally: repo.close()

    def test_required_contract_evidence_blocks_success(self):
        graph=GraphSpec.from_dict({'id':'g','nodes':[{'id':'m','kind':'model','input':{'prompt':'x'},'transitions':{'success':'END_SUCCESS'}}]})
        contract=TaskContract.from_dict({'objective':'goal','required_evidence':['tests']})
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'state.db')
            try:
                result=Scheduler(graph,repo,DeterministicFakeProvider([{'text':'ok'}]),state_dir=td).run('r','goal',contract=contract)
                self.assertEqual(result.status,'failed')
                self.assertTrue(any(e['type']=='run.contract_evidence_missing' for e in repo.list_events('r')))
            finally: repo.close()

    def test_requirement_check_passed_and_node_succeeded(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'state.db')
            try:
                graph={'id':'g','nodes':[{'id':'c','kind':'check','transitions':{'success':'END_SUCCESS'}}]}
                repo.create_run('r','g',graph,'goal')
                a=repo.start_attempt('r','c',1)
                repo.finalize_attempt(a,'succeeded',{'passed':True,'evidence':['ok']},event_type='node.succeeded')
                self.assertTrue(requirement_satisfied(repo,'r',{'type':'check_passed','node':'c'}))
                self.assertTrue(requirement_satisfied(repo,'r',{'type':'node_succeeded','node':'c'}))
            finally: repo.close()


if __name__ == '__main__': unittest.main()
