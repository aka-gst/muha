from __future__ import annotations

from pathlib import Path
from typing import Iterable

from .contract import TaskContract, VALID_CAPABILITIES


class CapabilityDenied(PermissionError):
    pass


class ToolGateway:
    def __init__(self, workspace: str | Path, contract: TaskContract, node_grants: dict[str, Iterable[str]]):
        self.workspace = Path(workspace).resolve()
        self.workspace.mkdir(parents=True, exist_ok=True)
        self.contract = contract
        self.node_grants = {k: set(v) for k, v in node_grants.items()}

    def _require(self, node_id: str, capability: str) -> None:
        if capability not in VALID_CAPABILITIES:
            raise CapabilityDenied(f'unsupported capability: {capability}')
        if capability not in set(self.contract.allowed_capabilities):
            raise CapabilityDenied(f'capability not allowed by task contract: {capability}')
        if capability not in self.node_grants.get(node_id, set()):
            raise CapabilityDenied(f'capability not granted to node {node_id}: {capability}')

    def _path(self, raw: str) -> Path:
        p = Path(raw)
        candidate = (self.workspace / p).resolve() if not p.is_absolute() else p.resolve()
        try:
            candidate.relative_to(self.workspace)
        except ValueError as exc:
            raise CapabilityDenied('workspace path escape denied') from exc
        return candidate

    def read_text(self, node_id: str, path: str) -> str:
        self._require(node_id, 'read_file')
        return self._path(path).read_text()

    def write_text(self, node_id: str, path: str, text: str) -> Path:
        self._require(node_id, 'write_file')
        target = self._path(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text)
        return target

    def require_command(self, node_id: str) -> None:
        self._require(node_id, 'run_command')
