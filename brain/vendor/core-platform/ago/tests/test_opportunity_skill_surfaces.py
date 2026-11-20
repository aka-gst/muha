import io
import json
import tempfile
import threading
import unittest
import urllib.request
from contextlib import redirect_stdout
from pathlib import Path

from ago.api import make_server
from ago.cli import main
from ago.opportunities import OpportunityCandidate, rank_opportunities
from ago.repository import Repository
from ago.skills import propose_skill


class OpportunitySkillSurfaceTests(unittest.TestCase):
    def test_cli_lists_opportunities_and_skills_and_approves_skill(self):
        with tempfile.TemporaryDirectory() as td:
            state=Path(td)/'state'; state.mkdir(); repo=Repository(state/'ago.sqlite3')
            try:
                c=OpportunityCandidate.from_dict({'id':'opp','title':'Opportunity','expected_value':.8,'evidence_strength':.8,'implementation_cost':.3,'reversibility':.8,'external_dependency_burden':.2,'risk':.2,'automation_potential':.8,'reusability':.8})
                repo.upsert_opportunity(rank_opportunities([c])[0])
                sid=propose_skill(repo,name='skill.x',version='1',instructions='do x',evidence={'score':.9})
            finally: repo.close()
            out=io.StringIO()
            with redirect_stdout(out): self.assertEqual(main(['opportunities','--state-dir',str(state)]),0)
            self.assertEqual(json.loads(out.getvalue())[0]['id'],'opp')
            self.assertEqual(main(['skill-approve',str(sid),'--state-dir',str(state),'--actor','human']),0)
            out=io.StringIO()
            with redirect_stdout(out): self.assertEqual(main(['skills','--state-dir',str(state)]),0)
            rows=json.loads(out.getvalue())
            self.assertEqual(rows[0]['status'],'approved')

    def test_api_lists_global_opportunities_and_skills(self):
        with tempfile.TemporaryDirectory() as td:
            db=Path(td)/'db.sqlite3'; repo=Repository(db)
            try:
                c=OpportunityCandidate.from_dict({'id':'opp','title':'Opportunity','expected_value':.8,'evidence_strength':.8,'implementation_cost':.3,'reversibility':.8,'external_dependency_burden':.2,'risk':.2,'automation_potential':.8,'reusability':.8})
                repo.upsert_opportunity(rank_opportunities([c])[0])
                propose_skill(repo,name='s',version='1',instructions='x',evidence={})
            finally: repo.close()
            server=make_server('127.0.0.1',0,db); t=threading.Thread(target=server.serve_forever,daemon=True); t.start()
            try:
                base=f'http://127.0.0.1:{server.server_port}'
                self.assertEqual(json.load(urllib.request.urlopen(base+'/opportunities'))[0]['id'],'opp')
                self.assertEqual(json.load(urllib.request.urlopen(base+'/skills'))[0]['name'],'s')
            finally: server.shutdown(); server.server_close(); t.join()


if __name__=='__main__': unittest.main()
