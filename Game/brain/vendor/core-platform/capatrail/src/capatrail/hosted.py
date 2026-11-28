from __future__ import annotations

import argparse
import hmac
import json
import os
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from .history import HistoryStore
from .monitor import validate_monitor_payload

MAX_BODY_BYTES = 1024 * 1024


def _handler_factory(store: HistoryStore, api_key: str):
    class Handler(BaseHTTPRequestHandler):
        server_version = "CapaTrailHosted/1.0"

        def log_message(self, fmt: str, *args) -> None:
            return

        def _json(self, status: int, body: dict) -> None:
            raw = json.dumps(body, ensure_ascii=False, sort_keys=True).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            self.wfile.write(raw)

        def _authorized(self) -> bool:
            supplied = self.headers.get("Authorization", "")
            expected = f"Bearer {api_key}"
            return hmac.compare_digest(supplied, expected)

        def _require_auth(self) -> bool:
            if self._authorized():
                return True
            self._json(HTTPStatus.UNAUTHORIZED, {"error": "unauthorized"})
            return False

        def do_GET(self) -> None:
            path = urlparse(self.path).path
            if path == "/healthz":
                self._json(HTTPStatus.OK, {"ok": True})
                return
            if path == "/v1/catalog":
                if not self._require_auth():
                    return
                self._json(HTTPStatus.OK, store.catalog())
                return
            self._json(HTTPStatus.NOT_FOUND, {"error": "not_found"})

        def do_POST(self) -> None:
            path = urlparse(self.path).path
            if path != "/v1/scans":
                self._json(HTTPStatus.NOT_FOUND, {"error": "not_found"})
                return
            if not self._require_auth():
                return
            if self.headers.get_content_type() != "application/json":
                self._json(HTTPStatus.UNSUPPORTED_MEDIA_TYPE, {"error": "content_type_must_be_application_json"})
                return
            try:
                length = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                self._json(HTTPStatus.BAD_REQUEST, {"error": "invalid_content_length"})
                return
            if length <= 0 or length > MAX_BODY_BYTES:
                self._json(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"error": "invalid_body_size"})
                return
            try:
                payload = json.loads(self.rfile.read(length))
                validate_monitor_payload(payload)
                result = store.record(
                    payload["name"],
                    payload,
                    source_url=payload.get("source_url"),
                )
            except (json.JSONDecodeError, ValueError) as exc:
                self._json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
                return
            self._json(HTTPStatus.OK, result)

    return Handler


def create_server(host: str, port: int, *, store: HistoryStore, api_key: str) -> ThreadingHTTPServer:
    if not api_key:
        raise ValueError("api_key must be non-empty")
    return ThreadingHTTPServer((host, port), _handler_factory(store, api_key))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="capatrail-hosted", description="Minimal privacy-preserving CapaTrail monitoring receiver")
    parser.add_argument("--db", default="capatrail-hosted.db")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8787)
    parser.add_argument("--token-env", default="CAPATRAIL_API_KEY")
    args = parser.parse_args(argv)
    token = os.environ.get(args.token_env, "")
    if not token:
        parser.error(f"environment variable {args.token_env} must be set")
    server = create_server(args.host, args.port, store=HistoryStore(Path(args.db)), api_key=token)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
