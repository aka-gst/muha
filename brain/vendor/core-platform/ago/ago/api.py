from __future__ import annotations

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from .repository import Repository
from .contract import TaskContract
from .graph import GraphSpec
from .lint import lint_graph
from .metrics import compute_run_metrics


def make_server(host: str, port: int, db_path: str | Path):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def _send(self, status, obj):
            raw = json.dumps(obj, sort_keys=True, default=str).encode()
            self.send_response(status)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def do_GET(self):
            path = urlparse(self.path).path
            if path == '/health':
                return self._send(200, {'ok': True})
            repo = Repository(db_path)
            try:
                parts = [x for x in path.split('/') if x]
                if parts == ['runs']:
                    return self._send(200, repo.list_runs())
                if parts == ['opportunities']:
                    return self._send(200, repo.list_opportunities())
                if parts == ['experiments']:
                    return self._send(200, repo.list_experiments())
                if parts == ['skills']:
                    return self._send(200, repo.list_skill_proposals())
                if len(parts) == 2 and parts[0] == 'runs':
                    run = repo.get_run(parts[1])
                    return self._send(200, run) if run else self._send(404, {'error': 'not_found'})
                if len(parts) == 3 and parts[0] == 'runs' and parts[2] == 'events':
                    return self._send(200, repo.list_events(parts[1]))
                if len(parts) == 3 and parts[0] == 'runs' and parts[2] == 'artifacts':
                    return self._send(200, repo.list_artifacts(parts[1]))
                if len(parts) == 3 and parts[0] == 'runs' and parts[2] == 'lint':
                    run = repo.get_run(parts[1])
                    if not run:
                        return self._send(404, {'error': 'not_found'})
                    graph = GraphSpec.from_dict(run['graph'])
                    contract = TaskContract.from_dict(run['task_contract']) if run.get('task_contract') else None
                    return self._send(200, [f.to_dict() for f in lint_graph(graph, contract)])
                if len(parts) == 3 and parts[0] == 'runs' and parts[2] == 'metrics':
                    if repo.get_run(parts[1]) is None:
                        return self._send(404, {'error': 'not_found'})
                    return self._send(200, compute_run_metrics(repo, parts[1]))
                if len(parts) == 3 and parts[0] == 'runs' and parts[2] == 'memory':
                    if repo.get_run(parts[1]) is None:
                        return self._send(404, {'error': 'not_found'})
                    return self._send(200, repo.list_memory(parts[1]))
                return self._send(404, {'error': 'not_found'})
            finally:
                repo.close()

        def do_POST(self): self._send(405, {'error': 'read_only'})
        do_PUT = do_POST
        do_DELETE = do_POST
        do_PATCH = do_POST

    return ThreadingHTTPServer((host, port), Handler)
