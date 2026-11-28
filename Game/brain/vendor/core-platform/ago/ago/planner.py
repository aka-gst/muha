from __future__ import annotations

from .graph import GraphPolicy, GraphSpec, GraphValidationError

_BUDGET_FIELDS = (
    'max_steps', 'max_wall_seconds', 'max_model_calls', 'max_input_tokens',
    'max_output_tokens', 'max_estimated_cost_usd', 'max_parallel'
)


def validate_child_graph(parent: GraphPolicy, raw_child: dict) -> GraphSpec:
    raw_policy = dict(raw_child.get('policy') or {})
    if raw_policy.get('allow_commands', False) and not parent.allow_commands:
        raise GraphValidationError('child graph cannot enable commands forbidden by parent')
    if parent.allow_commands:
        parent_set = set(parent.command_allowlist)
        child_list = tuple(raw_policy.get('command_allowlist', parent.command_allowlist))
        if not set(child_list).issubset(parent_set):
            raise GraphValidationError('child command allowlist exceeds parent')
    for field in _BUDGET_FIELDS:
        parent_value = getattr(parent, field)
        child_value = raw_policy.get(field, parent_value)
        if child_value > parent_value:
            raise GraphValidationError(f'child policy {field} exceeds parent budget')
    nodes = raw_child.get('nodes')
    if isinstance(nodes, list) and len(nodes) > 64:
        raise GraphValidationError('child graph exceeds 64 node limit')
    return GraphSpec.from_dict(raw_child)
