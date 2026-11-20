from __future__ import annotations

import argparse
import json
import sys
import uuid
from pathlib import Path

from .api import make_server
from .graph import GraphSpec
from .contract import TaskContract
from .lint import lint_graph
from .metrics import compute_run_metrics
from .http_provider import OpenAIResponsesProvider
from .provider import DeterministicFakeProvider
from .repository import Repository
from .replay import replay_run, run_digest
from .scheduler import Scheduler


def _db_path(state_dir: str | Path) -> Path:
    root = Path(state_dir)
    root.mkdir(parents=True, exist_ok=True)
    return root / 'ago.sqlite3'


def _provider(args):
    fake = getattr(args, 'fake_script', None)
    if fake:
        return DeterministicFakeProvider(json.loads(Path(fake).read_text()))
    if getattr(args, 'provider', None) == 'openai':
        return OpenAIResponsesProvider(model=getattr(args, 'model', None))
    return DeterministicFakeProvider([])


def _add_runtime_options(parser):
    parser.add_argument('--state-dir', default='state')
    parser.add_argument('--fake-script')
    parser.add_argument('--provider', choices=['fake','openai'], default='fake')
    parser.add_argument('--model')


def main(argv=None):
    p = argparse.ArgumentParser(prog='ago')
    sub = p.add_subparsers(dest='cmd', required=True)
    v = sub.add_parser('validate'); v.add_argument('graph')
    lint = sub.add_parser('lint'); lint.add_argument('graph')
    run = sub.add_parser('run'); run.add_argument('graph'); run.add_argument('--goal', required=True); run.add_argument('--run-id'); _add_runtime_options(run)
    resume = sub.add_parser('resume'); resume.add_argument('run_id'); _add_runtime_options(resume)
    st = sub.add_parser('status'); st.add_argument('run_id'); st.add_argument('--state-dir', default='state')
    ev = sub.add_parser('events'); ev.add_argument('run_id'); ev.add_argument('--state-dir', default='state')
    rp = sub.add_parser('replay'); rp.add_argument('run_id'); rp.add_argument('--state-dir', default='state')
    mt = sub.add_parser('metrics'); mt.add_argument('run_id'); mt.add_argument('--state-dir', default='state')
    mem = sub.add_parser('memory'); mem.add_argument('run_id'); mem.add_argument('--state-dir', default='state')
    opps = sub.add_parser('opportunities'); opps.add_argument('--state-dir', default='state')
    exps = sub.add_parser('experiments'); exps.add_argument('--state-dir', default='state')
    skills = sub.add_parser('skills'); skills.add_argument('--state-dir', default='state')
    for name in ('skill-approve','skill-reject'):
        q = sub.add_parser(name); q.add_argument('proposal_id', type=int); q.add_argument('--state-dir',default='state'); q.add_argument('--actor',default='human'); q.add_argument('--reason',default='')
    for name in ('memory-approve','memory-reject'):
        q = sub.add_parser(name); q.add_argument('run_id'); q.add_argument('proposal_id', type=int); q.add_argument('--state-dir',default='state'); q.add_argument('--actor',default='human'); q.add_argument('--reason',default='')
    for name in ('approve','reject'):
        q = sub.add_parser(name); q.add_argument('run_id'); q.add_argument('node_id'); q.add_argument('--state-dir',default='state'); q.add_argument('--actor',default='human'); q.add_argument('--reason',default='')
    demo = sub.add_parser('demo'); demo.add_argument('--state-dir', default='state-demo'); demo.add_argument('--approve', action='store_true')
    demo2 = sub.add_parser('demo-v2'); demo2.add_argument('--state-dir', default='state-demo-v2'); demo2.add_argument('--approve', action='store_true')
    serve = sub.add_parser('serve'); serve.add_argument('--state-dir',default='state'); serve.add_argument('--host',default='127.0.0.1'); serve.add_argument('--port',type=int,default=8765)
    try:
        a = p.parse_args(argv)
        if a.cmd == 'validate':
            GraphSpec.from_dict(json.loads(Path(a.graph).read_text()))
            print(json.dumps({'valid': True})); return 0
        if a.cmd == 'lint':
            raw = json.loads(Path(a.graph).read_text())
            graph = GraphSpec.from_dict(raw)
            contract_raw = raw.get('task_contract') if isinstance(raw, dict) else None
            contract = TaskContract.from_dict(contract_raw) if isinstance(contract_raw, dict) else None
            print(json.dumps({'findings':[f.to_dict() for f in lint_graph(graph, contract)]}, sort_keys=True)); return 0
        if a.cmd == 'run':
            graph_raw = json.loads(Path(a.graph).read_text())
            graph = GraphSpec.from_dict(graph_raw)
            repo = Repository(_db_path(a.state_dir))
            try:
                rid = a.run_id or uuid.uuid4().hex
                contract_raw = graph_raw.get('task_contract') if isinstance(graph_raw, dict) else None
                contract = TaskContract.from_dict(contract_raw) if isinstance(contract_raw, dict) else None
                result = Scheduler(graph, repo, _provider(a), state_dir=Path(a.state_dir)).run(rid, a.goal, contract=contract)
                print(json.dumps(result.__dict__, sort_keys=True, default=str)); return 0 if result.status in {'succeeded','waiting_approval'} else 1
            finally: repo.close()
        if a.cmd == 'resume':
            repo = Repository(_db_path(a.state_dir))
            try:
                run_row = repo.get_run(a.run_id)
                if not run_row: raise KeyError(a.run_id)
                graph = GraphSpec.from_dict(run_row['graph'])
                result = Scheduler(graph, repo, _provider(a), state_dir=Path(a.state_dir)).run(a.run_id, run_row['goal'])
                print(json.dumps(result.__dict__, sort_keys=True, default=str)); return 0 if result.status in {'succeeded','waiting_approval'} else 1
            finally: repo.close()
        if a.cmd == 'demo':
            graph_path = Path(__file__).resolve().parent.parent / 'examples' / 'demo_graph.json'
            graph = GraphSpec.from_dict(json.loads(graph_path.read_text()))
            script = [
                {'text':'draft not ready'}, {'text':'research VERIFIED'}, {'text':'repair VERIFIED'}
            ]
            repo = Repository(_db_path(a.state_dir))
            try:
                rid = 'demo'
                provider = DeterministicFakeProvider(script)
                result = Scheduler(graph, repo, provider, state_dir=Path(a.state_dir)).run(rid, 'demonstrate bounded graph orchestration')
                if result.status == 'waiting_approval' and a.approve:
                    repo.record_approval(rid, 'gate', 'approved', actor='demo-human', reason='explicit --approve flag')
                    result = Scheduler(graph, repo, provider, state_dir=Path(a.state_dir)).run(rid, 'demonstrate bounded graph orchestration')
                print(json.dumps(result.__dict__, sort_keys=True, default=str)); return 0 if result.status in {'succeeded','waiting_approval'} else 1
            finally: repo.close()
        if a.cmd == 'demo-v2':
            graph_path = Path(__file__).resolve().parent.parent / 'examples' / 'v2_harness_graph.json'
            raw = json.loads(graph_path.read_text())
            graph = GraphSpec.from_dict(raw)
            contract = TaskContract.from_dict(raw['task_contract'])
            script = [
                {'text':'research A with evidence'}, {'text':'research B with evidence'}
            ]
            repo = Repository(_db_path(a.state_dir))
            try:
                rid = 'demo-v2'
                provider = DeterministicFakeProvider(script)
                result = Scheduler(graph, repo, provider, state_dir=Path(a.state_dir)).run(rid, contract.objective, contract=contract)
                if result.status == 'waiting_approval' and a.approve:
                    repo.record_approval(rid, 'gate', 'approved', actor='demo-human', reason='explicit --approve flag')
                    result = Scheduler(graph, repo, provider, state_dir=Path(a.state_dir)).run(rid, contract.objective)
                print(json.dumps(result.__dict__, sort_keys=True, default=str)); return 0 if result.status in {'succeeded','waiting_approval'} else 1
            finally: repo.close()
        if a.cmd == 'serve':
            server = make_server(a.host, a.port, _db_path(a.state_dir))
            print(json.dumps({'host':a.host,'port':server.server_port}))
            try: server.serve_forever()
            except KeyboardInterrupt: pass
            finally: server.server_close()
            return 0
        repo = Repository(_db_path(a.state_dir))
        try:
            if a.cmd == 'status': print(json.dumps(repo.get_run(a.run_id), default=str, sort_keys=True)); return 0
            if a.cmd == 'events': print(json.dumps(repo.list_events(a.run_id), default=str, sort_keys=True)); return 0
            if a.cmd == 'replay': print(json.dumps({'digest':run_digest(repo,a.run_id),'replay':replay_run(repo,a.run_id)}, default=str, sort_keys=True)); return 0
            if a.cmd == 'metrics': print(json.dumps(compute_run_metrics(repo,a.run_id), default=str, sort_keys=True)); return 0
            if a.cmd == 'memory': print(json.dumps(repo.list_memory(a.run_id), default=str, sort_keys=True)); return 0
            if a.cmd == 'opportunities': print(json.dumps(repo.list_opportunities(), default=str, sort_keys=True)); return 0
            if a.cmd == 'experiments': print(json.dumps(repo.list_experiments(), default=str, sort_keys=True)); return 0
            if a.cmd == 'skills': print(json.dumps(repo.list_skill_proposals(), default=str, sort_keys=True)); return 0
            if a.cmd in {'skill-approve','skill-reject'}:
                repo.decide_skill(a.proposal_id,'approved' if a.cmd=='skill-approve' else 'rejected',actor=a.actor,reason=a.reason); return 0
            if a.cmd in {'memory-approve','memory-reject'}:
                repo.decide_memory(a.run_id,a.proposal_id,'approved' if a.cmd=='memory-approve' else 'rejected',actor=a.actor,reason=a.reason); return 0
            if a.cmd in {'approve','reject'}:
                repo.record_approval(a.run_id,a.node_id,'approved' if a.cmd=='approve' else 'rejected',actor=a.actor,reason=a.reason); return 0
        finally:
            repo.close()
    except SystemExit:
        raise
    except Exception as exc:
        print(json.dumps({'error':type(exc).__name__,'message':str(exc)}), file=sys.stderr)
        return 2

if __name__ == '__main__':
    raise SystemExit(main())
