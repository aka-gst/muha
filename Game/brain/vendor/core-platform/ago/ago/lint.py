from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from .contract import TaskContract
from .evidence import transition_requirements, transition_target
from .graph import GraphSpec, TERMINALS


@dataclass(frozen=True)
class LintFinding:
    code: str
    severity: str
    node_id: str | None
    message: str

    def to_dict(self) -> dict[str, Any]:
        return {'code': self.code, 'severity': self.severity, 'node_id': self.node_id, 'message': self.message}


def lint_graph(graph: GraphSpec, contract: TaskContract | None = None) -> list[LintFinding]:
    findings: list[LintFinding] = []
    by_id = {n.id: n for n in graph.nodes}
    has_gate = any(n.kind == 'human_gate' for n in graph.nodes)

    for node in graph.nodes:
        if node.kind in {'model', 'check'} and node.config.get('context_mode') != 'independent':
            model_deps = [d for d in node.depends_on if by_id[d].kind == 'model']
            source_node = node.input.get('source_node') if node.kind == 'check' else None
            if model_deps or (isinstance(source_node, str) and source_node in by_id and by_id[source_node].kind == 'model'):
                findings.append(LintFinding('SELF_REVIEW','warning',node.id,'verifier consumes model-worker output without independent context mode'))

        grants = node.config.get('capabilities', [])
        if isinstance(grants, list):
            needed: set[str] = set()
            if node.kind == 'command':
                needed.add('run_command')
            elif node.kind == 'tool':
                cap = node.input.get('capability')
                if isinstance(cap, str): needed.add(cap)
            extras = sorted(set(x for x in grants if isinstance(x, str)) - needed)
            if extras:
                findings.append(LintFinding('EXCESS_CAPABILITY','warning',node.id,f'capabilities exceed node needs: {extras}'))

        if node.kind == 'memory_write' and not has_gate:
            findings.append(LintFinding('MEMORY_WITHOUT_GATE','warning',node.id,'durable memory proposal exists without a human gate in the graph'))

        success_transition = node.transitions.get('success')
        if success_transition is not None and transition_target(success_transition) == 'END_SUCCESS':
            has_requirements = bool(transition_requirements(success_transition))
            contract_has = bool(contract and contract.required_evidence)
            if not has_requirements and not contract_has:
                findings.append(LintFinding('MISSING_EVIDENCE_GATE','warning',node.id,'successful terminal transition has no machine evidence requirement'))

    if contract and contract.authority == 'external_action' and not has_gate:
        findings.append(LintFinding('UNGATED_EXTERNAL_AUTHORITY','error',None,'external_action authority requires a human gate'))

    root_models = [n for n in graph.nodes if n.kind == 'model' and not n.depends_on]
    if graph.policy.max_parallel == 1 and len(root_models) >= 2:
        findings.append(LintFinding('FAKE_PARALLELISM','info',None,'independent root model nodes are serialized by max_parallel=1'))

    return sorted(findings, key=lambda f: (f.severity, f.code, f.node_id or ''))
