import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import json
import tempfile
from pathlib import Path

from ago.cli import main
from ago.repository import Repository
from ago.replay import run_digest


def one_run():
    td = tempfile.TemporaryDirectory()
    state = Path(td.name) / 'state'
    code = main(['demo','--state-dir',str(state),'--approve'])
    if code != 0:
        raise RuntimeError(f'demo returned {code}')
    repo = Repository(state / 'ago.sqlite3')
    try:
        run = repo.get_run('demo')
        digest = run_digest(repo, 'demo')
        artifacts = repo.list_artifacts('demo')
    finally:
        repo.close()
    return td, run, digest, artifacts

a, run_a, digest_a, arts_a = one_run()
b, run_b, digest_b, arts_b = one_run()
try:
    if run_a['status'] != 'succeeded' or run_b['status'] != 'succeeded':
        raise SystemExit('demo did not succeed')
    if digest_a != digest_b:
        raise SystemExit(f'determinism failure: {digest_a} != {digest_b}')
    if len(arts_a) < 3 or len(arts_b) < 3:
        raise SystemExit('demo did not persist expected artifacts')
    print(json.dumps({'demo':'PASS','digest':digest_a,'artifacts':len(arts_a)},sort_keys=True))
finally:
    a.cleanup(); b.cleanup()
