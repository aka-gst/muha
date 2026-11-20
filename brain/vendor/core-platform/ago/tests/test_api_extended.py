import json,tempfile,threading,unittest,urllib.request
from pathlib import Path
from ago.api import make_server
from ago.repository import Repository

class ExtendedApiTests(unittest.TestCase):
 def test_lists_runs_events_and_artifacts(self):
  with tempfile.TemporaryDirectory() as td:
   db=Path(td)/'db.sqlite3'; r=Repository(db); r.create_run('r','g',{'id':'g'},'goal','running'); r.append_event('r','x',{}); r.close()
   server=make_server('127.0.0.1',0,db); t=threading.Thread(target=server.serve_forever,daemon=True); t.start()
   try:
    base=f'http://127.0.0.1:{server.server_port}'
    self.assertEqual(json.load(urllib.request.urlopen(base+'/runs'))[0]['id'],'r')
    self.assertEqual(json.load(urllib.request.urlopen(base+'/runs/r/events'))[0]['type'],'x')
    self.assertEqual(json.load(urllib.request.urlopen(base+'/runs/r/artifacts')),[])
   finally: server.shutdown(); server.server_close(); t.join()
if __name__=='__main__': unittest.main()

class V2LintApiTests(unittest.TestCase):
 def test_run_lint_endpoint(self):
  with tempfile.TemporaryDirectory() as td:
   db=Path(td)/'db.sqlite3'; r=Repository(db)
   graph={'id':'g','nodes':[{'id':'m','kind':'model','transitions':{'success':'END_SUCCESS'}}]}
   r.create_run('r','g',graph,'goal','running'); r.close()
   server=make_server('127.0.0.1',0,db); t=threading.Thread(target=server.serve_forever,daemon=True); t.start()
   try:
    data=json.load(urllib.request.urlopen(f'http://127.0.0.1:{server.server_port}/runs/r/lint'))
    self.assertTrue(any(x['code']=='MISSING_EVIDENCE_GATE' for x in data))
   finally: server.shutdown(); server.server_close(); t.join()
