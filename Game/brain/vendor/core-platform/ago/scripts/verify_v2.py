import contextlib
import io
import json
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from ago.cli import main
from ago.repository import Repository
from ago.replay import run_digest


def one_run():
    td=tempfile.TemporaryDirectory()
    state=Path(td.name)/'state'
    sink=io.StringIO()
    with contextlib.redirect_stdout(sink):
        code=main(['demo-v2','--state-dir',str(state),'--approve'])
    if code != 0:
        td.cleanup()
        raise RuntimeError(f'v2 demo returned {code}: {sink.getvalue()}')
    repo=Repository(state/'ago.sqlite3')
    try:
        run=repo.get_run('demo-v2')
        digest=run_digest(repo,'demo-v2')
        artifacts=repo.list_artifacts('demo-v2')
        proposals=repo.list_memory_proposals('demo-v2')
    finally:
        repo.close()
    return td, run, digest, artifacts, proposals


a, run_a, digest_a, arts_a, mem_a=one_run()
b, run_b, digest_b, arts_b, mem_b=one_run()
try:
    if run_a['status'] != 'succeeded' or run_b['status'] != 'succeeded':
        raise SystemExit('v2 demo did not succeed')
    if digest_a != digest_b:
        raise SystemExit(f'v2 determinism failure: {digest_a} != {digest_b}')
    if len(arts_a) < 2 or len(arts_b) < 2:
        raise SystemExit('v2 demo did not persist expected artifacts')
    if not mem_a or not mem_b or mem_a[0]['status'] != 'pending' or mem_b[0]['status'] != 'pending':
        raise SystemExit('v2 demo memory proposal should remain pending')
    print(json.dumps({
        'v2_demo':'PASS',
        'digest_a':digest_a,
        'digest_b':digest_b,
        'artifacts':min(len(arts_a),len(arts_b)),
        'memory_status':'pending',
    },sort_keys=True))
finally:
    a.cleanup(); b.cleanup()
