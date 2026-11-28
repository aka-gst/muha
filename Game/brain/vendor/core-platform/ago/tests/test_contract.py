import tempfile
import unittest
from pathlib import Path

from ago.contract import TaskContract, TaskContractError
from ago.repository import Repository
from ago.graph import GraphSpec
from ago.provider import DeterministicFakeProvider
from ago.scheduler import Scheduler


class TaskContractTests(unittest.TestCase):
    def test_contract_validates_authority_and_capabilities(self):
        c = TaskContract.from_dict({
            'objective': 'build report',
            'non_goals': ['deploy'],
            'constraints': ['cite sources'],
            'allowed_capabilities': ['read_file', 'write_file'],
            'required_evidence': ['report.md'],
            'authority': 'workspace_write',
        })
        self.assertEqual(c.objective, 'build report')
        self.assertEqual(c.allowed_capabilities, ('read_file', 'write_file'))
        with self.assertRaises(TaskContractError):
            TaskContract.from_dict({'objective': 'x', 'authority': 'root'})
        with self.assertRaises(TaskContractError):
            TaskContract.from_dict({'objective': 'x', 'allowed_capabilities': ['shell_everything']})

    def test_contract_capability_subset_fails_closed(self):
        c = TaskContract.from_dict({'objective':'x','allowed_capabilities':['read_file']})
        c.require_capabilities(['read_file'])
        with self.assertRaises(TaskContractError):
            c.require_capabilities(['write_file'])

    def test_repository_persists_contract(self):
        with tempfile.TemporaryDirectory() as td:
            repo = Repository(Path(td) / 'db.sqlite3')
            try:
                contract = TaskContract.from_dict({'objective':'x','constraints':['safe']})
                repo.create_run('r1','g',{'id':'g'},'goal',task_contract=contract.to_dict())
                row = repo.get_run('r1')
                self.assertEqual(row['task_contract']['objective'], 'x')
                self.assertEqual(row['task_contract']['constraints'], ['safe'])
            finally:
                repo.close()

    def test_scheduler_persists_explicit_contract(self):
        with tempfile.TemporaryDirectory() as td:
            repo = Repository(Path(td) / 'db.sqlite3')
            try:
                graph = GraphSpec.from_dict({'id':'g','nodes':[{'id':'m','kind':'model','input':{'prompt':'x'},'transitions':{'success':'END_SUCCESS'}}]})
                contract = TaskContract.from_dict({'objective':'contract objective','constraints':['bounded']})
                result = Scheduler(graph, repo, DeterministicFakeProvider([{'text':'ok'}]), state_dir=td).run('r2','fallback goal', contract=contract)
                self.assertEqual(result.status, 'succeeded')
                self.assertEqual(repo.get_run('r2')['task_contract']['objective'], 'contract objective')
            finally:
                repo.close()


if __name__ == '__main__':
    unittest.main()
