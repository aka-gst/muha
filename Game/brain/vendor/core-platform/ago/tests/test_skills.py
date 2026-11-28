import tempfile
import unittest
from pathlib import Path

from ago.context import compile_context
from ago.contract import TaskContract
from ago.graph import GraphSpec
from ago.repository import Repository
from ago.skills import propose_skill


class SkillTests(unittest.TestCase):
    def test_skill_pending_until_human_approval(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3')
            try:
                sid=propose_skill(repo,name='research.verify',version='1.0.0',instructions='verify claims',evidence={'tests':3})
                self.assertEqual(repo.list_approved_skills(),[])
                repo.decide_skill(sid,'approved',actor='human',reason='eval passed')
                skills=repo.list_approved_skills()
                self.assertEqual(skills[0]['name'],'research.verify')
                self.assertEqual(skills[0]['instructions'],'verify claims')
            finally: repo.close()

    def test_rejected_skill_never_visible(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3')
            try:
                sid=propose_skill(repo,name='bad',version='1',instructions='bad',evidence={})
                repo.decide_skill(sid,'rejected',actor='human')
                self.assertEqual(repo.list_approved_skills(),[])
            finally: repo.close()

    def test_planner_context_receives_only_approved_skills(self):
        graph=GraphSpec.from_dict({'id':'g','nodes':[{'id':'p','kind':'planner','transitions':{'success':'END_SUCCESS'}}]})
        contract=TaskContract.from_dict({'objective':'plan'})
        skills=[{'name':'approved','version':'1','instructions':'do x','status':'approved'},{'name':'pending','version':'1','instructions':'do y','status':'pending'}]
        ctx=compile_context(contract,graph.nodes[0],{},skills=skills)
        self.assertEqual([x['name'] for x in ctx['skills']],['approved'])

if __name__=='__main__': unittest.main()
