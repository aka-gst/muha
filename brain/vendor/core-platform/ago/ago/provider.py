from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Protocol
import threading


@dataclass(frozen=True)
class ModelRequest:
    prompt: str
    json_schema: dict[str, Any] | None = None
    model: str | None = None
    metadata: dict[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class ModelResponse:
    text: str
    parsed_json: Any = None
    model: str = "unknown"
    input_tokens: int = 0
    output_tokens: int = 0
    estimated_cost_usd: float = 0.0
    latency_ms: int = 0
    metadata: dict[str, Any] = field(default_factory=dict)


class ProviderError(RuntimeError):
    def __init__(self, code: str, message: str, *, retryable: bool = False):
        super().__init__(message)
        self.code = code
        self.retryable = retryable


class ModelProvider(Protocol):
    def complete(self, request: ModelRequest) -> ModelResponse: ...


class DeterministicFakeProvider:
    def __init__(self, script: list[dict[str, Any]]):
        self.script = list(script)
        self.calls = 0
        self._lock = threading.Lock()

    def complete(self, request: ModelRequest) -> ModelResponse:
        with self._lock:
            requested = request.metadata.get('script_index') if isinstance(request.metadata, dict) else None
            index = int(requested) if requested is not None else self.calls
            if index < 0 or index >= len(self.script):
                raise ProviderError("script_exhausted", "deterministic fake script exhausted")
            item = self.script[index]
            self.calls += 1
        if "error" in item:
            err = item["error"]
            raise ProviderError(str(err.get("code", "fake_error")), str(err.get("message", "fake provider error")),
                                retryable=bool(err.get("retryable", False)))
        return ModelResponse(
            text=str(item.get("text", "")),
            parsed_json=item.get("json"),
            model=str(item.get("model", request.model or "deterministic-fake")),
            input_tokens=int(item.get("input_tokens", 0)),
            output_tokens=int(item.get("output_tokens", 0)),
            estimated_cost_usd=float(item.get("estimated_cost_usd", 0.0)),
            latency_ms=int(item.get("latency_ms", 0)),
            metadata=dict(item.get("metadata", {})),
        )
