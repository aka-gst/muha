from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path

from .safety import validate_run_id


@dataclass(frozen=True)
class Artifact:
    run_id: str
    logical_name: str
    digest: str
    path: str
    size: int
    mime: str | None
    producer_node: str
    source_nodes: tuple[str, ...]
    created_at: str


class ArtifactStore:
    def __init__(self, state_dir: str | Path):
        self.state_dir = Path(state_dir)

    def _root(self, run_id: str) -> Path:
        validate_run_id(run_id)
        root = self.state_dir / 'runs' / run_id / 'artifacts'
        root.mkdir(parents=True, exist_ok=True)
        return root

    def put_bytes(self, run_id: str, logical_name: str, data: bytes, *, producer_node: str,
                  source_nodes: list[str] | tuple[str, ...] = (), mime: str | None = None) -> Artifact:
        digest = sha256(data).hexdigest()
        path = self._root(run_id) / digest
        if path.exists():
            if sha256(path.read_bytes()).hexdigest() != digest:
                raise IOError(f'artifact digest collision/corruption at {path}')
        else:
            tmp = path.with_suffix('.tmp')
            tmp.write_bytes(data)
            tmp.replace(path)
        return Artifact(
            run_id=run_id,
            logical_name=logical_name,
            digest=digest,
            path=str(path),
            size=len(data),
            mime=mime,
            producer_node=producer_node,
            source_nodes=tuple(source_nodes),
            created_at=datetime.now(timezone.utc).isoformat(),
        )

    def put_text(self, run_id: str, logical_name: str, text: str, *, producer_node: str,
                 source_nodes: list[str] | tuple[str, ...] = (), mime: str | None = 'text/plain') -> Artifact:
        return self.put_bytes(run_id, logical_name, text.encode('utf-8'), producer_node=producer_node,
                              source_nodes=source_nodes, mime=mime)

    def read_bytes(self, artifact: Artifact) -> bytes:
        return Path(artifact.path).read_bytes()

    def verify(self, artifact: Artifact) -> bool:
        path = Path(artifact.path)
        return path.exists() and path.stat().st_size == artifact.size and sha256(path.read_bytes()).hexdigest() == artifact.digest
