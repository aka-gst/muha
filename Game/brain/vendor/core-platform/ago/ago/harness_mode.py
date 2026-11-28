from __future__ import annotations

from typing import Any

from .contract import TaskContract
from .graph import GraphSpec


def _has_cycle(graph: GraphSpec) -> bool:
    ids={n.id for n in graph.nodes}
    edges={n.id:set() for n in graph.nodes}
    for n in graph.nodes:
        edges[n.id].update(d for d in n.depends_on if d in ids)
        for raw in n.transitions.values():
            target = raw if isinstance(raw,str) else raw.get('target') if isinstance(raw,dict) else None
            if target in ids:
                edges[n.id].add(target)
    visiting=set(); visited=set()
    def dfs(x):
        if x in visiting: return True
        if x in visited: return False
        visiting.add(x)
        for y in edges[x]:
            if dfs(y): return True
        visiting.remove(x); visited.add(x); return False
    return any(dfs(x) for x in ids)


def recommend_harness_mode(graph: GraphSpec, contract: TaskContract) -> dict[str, Any]:
    reasons: list[str]=[]
    if contract.authority == 'external_action': reasons.append('external_authority')
    elif contract.authority == 'workspace_write': reasons.append('workspace_write')
    if contract.required_evidence: reasons.append('required_evidence')
    if len(graph.nodes) >= 5: reasons.append('large_graph')
    if _has_cycle(graph): reasons.append('cycles')
    if graph.policy.allow_commands or any(n.kind == 'command' for n in graph.nodes): reasons.append('command_use')
    if any(n.kind == 'human_gate' for n in graph.nodes): reasons.append('human_gate')
    if any(n.kind == 'memory_write' for n in graph.nodes): reasons.append('durable_memory')
    risk_reasons=set(reasons)
    if contract.harness_mode in {'lean','full'}:
        return {'selected':contract.harness_mode,'recommended':contract.harness_mode,'reasons':reasons or ['explicit_mode']}
    if risk_reasons:
        return {'selected':'auto','recommended':'full','reasons':reasons}
    return {'selected':'auto','recommended':'lean','reasons':['short_advisory']}
