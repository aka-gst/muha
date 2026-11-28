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
from ago.repository import Repository


class V2SurfaceTests(unittest.TestCase):
    def test_cli_metrics_and_memory_decision(self):
        with tempfile.TemporaryDirectory() as td:
            state=Path(td)/'state'; state.mkdir()
            db=state/'ago.sqlite3'
            repo=Repository(db)
            try:
                graph={'id':'g','nodes':[{'id':'mem','kind':'memory_write','transitions':{'success':'END_SUCCESS'}}]}
                repo.create_run('r','g',graph,'goal','succeeded')
                pid=repo.propose_memory('r','lesson',{'v':1},producer_node='mem',source_nodes=[],rationale='x')
            finally: repo.close()
            self.assertEqual(main(['memory-approve','r',str(pid),'--state-dir',str(state),'--actor','human']),0)
            out=io.StringIO()
            with redirect_stdout(out):
                self.assertEqual(main(['memory','r','--state-dir',str(state)]),0)
            self.assertEqual(json.loads(out.getvalue())['lesson'],{'v':1})
            out=io.StringIO()
            with redirect_stdout(out):
                self.assertEqual(main(['metrics','r','--state-dir',str(state)]),0)
            self.assertEqual(json.loads(out.getvalue())['terminal_status'],'succeeded')

    def test_api_metrics_and_memory(self):
        with tempfile.TemporaryDirectory() as td:
            db=Path(td)/'db.sqlite3'; repo=Repository(db)
            try:
                graph={'id':'g','nodes':[{'id':'x','kind':'merge','transitions':{'success':'END_SUCCESS'}}]}
                repo.create_run('r','g',graph,'goal','succeeded')
                pid=repo.propose_memory('r','k','v',producer_node='x',source_nodes=[],rationale='x')
                repo.decide_memory('r',pid,'approved',actor='human')
            finally: repo.close()
            server=make_server('127.0.0.1',0,db); t=threading.Thread(target=server.serve_forever,daemon=True); t.start()
            try:
                base=f'http://127.0.0.1:{server.server_port}'
                self.assertEqual(json.load(urllib.request.urlopen(base+'/runs/r/memory')),{'k':'v'})
                self.assertEqual(json.load(urllib.request.urlopen(base+'/runs/r/metrics'))['terminal_status'],'succeeded')
            finally: server.shutdown(); server.server_close(); t.join()


if __name__=='__main__': unittest.main()
