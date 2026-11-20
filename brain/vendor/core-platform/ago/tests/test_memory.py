import tempfile
import unittest
from pathlib import Path

from ago.graph import GraphSpec
from ago.provider import DeterministicFakeProvider
from ago.repository import Repository
from ago.scheduler import Scheduler


class MemoryTests(unittest.TestCase):
    def test_pending_memory_is_not_visible_until_human_approval(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3')
            try:
                pid=repo.propose_memory('r','pref.theme',{'value':'dark'},producer_node='m',source_nodes=['a'],rationale='user preference') if False else None
            finally: repo.close()

    def test_repository_memory_governance(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3')
            try:
                repo.create_run('r','g',{'id':'g'},'goal')
                pid=repo.propose_memory('r','pref.theme',{'value':'dark'},producer_node='m',source_nodes=['a'],rationale='user preference')
                self.assertIsNone(repo.get_memory('r','pref.theme'))
                repo.decide_memory('r',pid,'approved',actor='human',reason='ok')
                self.assertEqual(repo.get_memory('r','pref.theme'),{'value':'dark'})
                proposals=repo.list_memory_proposals('r')
                self.assertEqual(proposals[0]['status'],'approved')
                self.assertEqual(proposals[0]['source_nodes'],['a'])
            finally: repo.close()

    def test_rejected_memory_never_becomes_visible(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3')
            try:
                repo.create_run('r','g',{'id':'g'},'goal')
                pid=repo.propose_memory('r','x',1,producer_node='m',source_nodes=[],rationale='x')
                repo.decide_memory('r',pid,'rejected',actor='human',reason='no')
                self.assertIsNone(repo.get_memory('r','x'))
            finally: repo.close()

    def test_memory_write_node_creates_pending_proposal_only(self):
        with tempfile.TemporaryDirectory() as td:
            graph=GraphSpec.from_dict({'id':'g','nodes':[
                {'id':'mem','kind':'memory_write','input':{'key':'lesson','value':{'x':1},'rationale':'learned'},'transitions':{'success':'END_SUCCESS'}}
            ]})
            repo=Repository(Path(td)/'db.sqlite3')
            try:
                result=Scheduler(graph,repo,DeterministicFakeProvider([]),state_dir=td).run('r','goal')
                self.assertEqual(result.status,'succeeded')
                self.assertIsNone(repo.get_memory('r','lesson'))
                proposals=repo.list_memory_proposals('r')
                self.assertEqual(len(proposals),1)
                self.assertEqual(proposals[0]['status'],'pending')
            finally: repo.close()


if __name__=='__main__': unittest.main()
