import json,tempfile,threading,unittest,urllib.request
from pathlib import Path
from ago.api import make_server
from ago.repository import Repository

class ApiTests(unittest.TestCase):
 def test_read_only_health_and_run(self):
  with tempfile.TemporaryDirectory() as td:
   db=Path(td)/'db.sqlite3'; r=Repository(db); r.create_run('r','g',{'id':'g'},'goal','running'); r.close()
   server=make_server('127.0.0.1',0,db); t=threading.Thread(target=server.serve_forever,daemon=True); t.start()
   try:
    base=f'http://127.0.0.1:{server.server_port}'
    self.assertEqual(json.load(urllib.request.urlopen(base+'/health'))['ok'],True)
    self.assertEqual(json.load(urllib.request.urlopen(base+'/runs/r'))['id'],'r')
    req=urllib.request.Request(base+'/runs/r',data=b'{}',method='POST')
    with self.assertRaises(Exception): urllib.request.urlopen(req)
   finally: server.shutdown(); server.server_close(); t.join()
if __name__=='__main__': unittest.main()
