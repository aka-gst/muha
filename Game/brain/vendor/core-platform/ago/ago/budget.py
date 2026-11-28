from __future__ import annotations

from dataclasses import dataclass
from time import monotonic
from typing import Any

from .graph import GraphPolicy


class BudgetExceeded(RuntimeError):
    def __init__(self, dimension: str, limit: float, actual: float):
        super().__init__(f'budget exceeded: {dimension} {actual} > {limit}')
        self.dimension = dimension
        self.limit = limit
        self.actual = actual


@dataclass
class BudgetState:
    model_calls: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    estimated_cost_usd: float = 0.0


class BudgetTracker:
    def __init__(self, policy: GraphPolicy, *, initial: dict[str, Any] | None = None):
        self.policy = policy
        self.started = monotonic()
        raw = initial or {}
        self.state = BudgetState(
            model_calls=int(raw.get('model_calls',0)),
            input_tokens=int(raw.get('input_tokens',0)),
            output_tokens=int(raw.get('output_tokens',0)),
            estimated_cost_usd=float(raw.get('estimated_cost_usd',0.0)),
        )

    def _check(self, dimension: str, actual: float, limit: float) -> None:
        if limit >= 0 and actual > limit:
            raise BudgetExceeded(dimension, limit, actual)

    def check_wall_time(self) -> None:
        self._check('wall_seconds', monotonic()-self.started, float(self.policy.max_wall_seconds))

    def before_model_call(self) -> None:
        self.check_wall_time()
        next_calls = self.state.model_calls + 1
        self._check('model_calls', next_calls, self.policy.max_model_calls)
        self.state.model_calls = next_calls

    def after_model_response(self, response: Any) -> None:
        self.state.input_tokens += int(getattr(response,'input_tokens',0) or 0)
        self.state.output_tokens += int(getattr(response,'output_tokens',0) or 0)
        self.state.estimated_cost_usd += float(getattr(response,'estimated_cost_usd',0.0) or 0.0)
        self._check('input_tokens', self.state.input_tokens, self.policy.max_input_tokens)
        self._check('output_tokens', self.state.output_tokens, self.policy.max_output_tokens)
        self._check('estimated_cost_usd', self.state.estimated_cost_usd, self.policy.max_estimated_cost_usd)
        self.check_wall_time()

    def snapshot(self) -> dict[str, Any]:
        return {
            'model_calls': self.state.model_calls,
            'input_tokens': self.state.input_tokens,
            'output_tokens': self.state.output_tokens,
            'estimated_cost_usd': round(self.state.estimated_cost_usd, 12),
        }
