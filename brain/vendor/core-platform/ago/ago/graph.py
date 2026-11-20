from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from .evidence import EvidenceRequirementError, transition_target

TERMINALS = {"END_SUCCESS", "END_FAILURE"}
NODE_KINDS = {"model", "command", "check", "merge", "human_gate", "planner", "tool", "memory_write"}


class GraphValidationError(ValueError):
    pass


@dataclass(frozen=True)
class GraphPolicy:
    max_steps: int = 100
    max_parallel: int = 4
    max_wall_seconds: float = 3600.0
    max_model_calls: int = 100
    max_input_tokens: int = 1_000_000
    max_output_tokens: int = 200_000
    max_estimated_cost_usd: float = 100.0
    default_node_max_runs: int = 1
    allow_commands: bool = False
    command_allowlist: tuple[str, ...] = ()

    @classmethod
    def from_dict(cls, raw: dict[str, Any] | None) -> "GraphPolicy":
        raw = raw or {}
        values = dict(raw)
        if "command_allowlist" in values:
            values["command_allowlist"] = tuple(values["command_allowlist"])
        try:
            p = cls(**values)
        except TypeError as exc:
            raise GraphValidationError(f"invalid policy field: {exc}") from exc
        if p.max_steps <= 0:
            raise GraphValidationError("policy.max_steps must be > 0")
        if p.max_parallel <= 0:
            raise GraphValidationError("policy.max_parallel must be > 0")
        if p.default_node_max_runs <= 0:
            raise GraphValidationError("policy.default_node_max_runs must be > 0")
        for name in ("max_wall_seconds", "max_model_calls", "max_input_tokens", "max_output_tokens", "max_estimated_cost_usd"):
            if getattr(p, name) < 0:
                raise GraphValidationError(f"policy.{name} must be >= 0")
        return p


@dataclass(frozen=True)
class NodeSpec:
    id: str
    kind: str
    depends_on: tuple[str, ...] = ()
    input: dict[str, Any] = field(default_factory=dict)
    transitions: dict[str, Any] = field(default_factory=dict)
    max_runs: int = 1
    config: dict[str, Any] = field(default_factory=dict)

    @classmethod
    def from_dict(cls, raw: dict[str, Any], policy: GraphPolicy) -> "NodeSpec":
        if not isinstance(raw, dict):
            raise GraphValidationError("node must be an object")
        node_id = raw.get("id")
        if not isinstance(node_id, str) or not node_id or not node_id.replace("_", "a").replace("-", "a").isalnum():
            raise GraphValidationError("node.id must be a non-empty simple identifier")
        kind = raw.get("kind")
        if kind not in NODE_KINDS:
            raise GraphValidationError(f"unsupported node kind: {kind}")
        max_runs = raw.get("max_runs", policy.default_node_max_runs)
        if not isinstance(max_runs, int) or max_runs < 0:
            raise GraphValidationError("node.max_runs must be an integer >= 0")
        depends = raw.get("depends_on", [])
        if not isinstance(depends, list) or not all(isinstance(x, str) for x in depends):
            raise GraphValidationError("node.depends_on must be a list of node IDs")
        transitions = raw.get("transitions", {})
        if not isinstance(transitions, dict) or not all(isinstance(k, str) for k in transitions):
            raise GraphValidationError("node.transitions must be an outcome mapping")
        try:
            for value in transitions.values():
                transition_target(value)
        except EvidenceRequirementError as exc:
            raise GraphValidationError(str(exc)) from exc
        input_data = raw.get("input", {})
        config = raw.get("config", {})
        if not isinstance(input_data, dict) or not isinstance(config, dict):
            raise GraphValidationError("node input/config must be objects")
        return cls(node_id, kind, tuple(depends), input_data, dict(transitions), max_runs, config)


@dataclass(frozen=True)
class GraphSpec:
    id: str
    policy: GraphPolicy
    nodes: tuple[NodeSpec, ...]

    @classmethod
    def from_dict(cls, raw: dict[str, Any]) -> "GraphSpec":
        if not isinstance(raw, dict):
            raise GraphValidationError("graph must be an object")
        graph_id = raw.get("id")
        if not isinstance(graph_id, str) or not graph_id:
            raise GraphValidationError("graph.id is required")
        policy = GraphPolicy.from_dict(raw.get("policy"))
        raw_nodes = raw.get("nodes")
        if not isinstance(raw_nodes, list) or not raw_nodes:
            raise GraphValidationError("graph.nodes must be a non-empty list")
        nodes = tuple(NodeSpec.from_dict(n, policy) for n in raw_nodes)
        cls._validate(policy, nodes)
        return cls(graph_id, policy, nodes)

    @staticmethod
    def _validate(policy: GraphPolicy, nodes: tuple[NodeSpec, ...]) -> None:
        ids = [n.id for n in nodes]
        if len(ids) != len(set(ids)):
            raise GraphValidationError("duplicate node IDs")
        id_set = set(ids)
        for n in nodes:
            if n.kind == "command" and not policy.allow_commands:
                raise GraphValidationError("command node forbidden by graph policy")
            unknown_deps = set(n.depends_on) - id_set
            if unknown_deps:
                raise GraphValidationError(f"unknown dependencies for {n.id}: {sorted(unknown_deps)}")
            for value in n.transitions.values():
                target = transition_target(value)
                if target not in id_set and target not in TERMINALS:
                    raise GraphValidationError(f"unknown transition target {target!r} from {n.id}")
        # Every graph must expose at least one explicit terminal transition.
        if not any(transition_target(t) in TERMINALS for n in nodes for t in n.transitions.values()):
            raise GraphValidationError("graph has no terminal transition")
        # Reject cycles that contain any unbounded node (max_runs == 0).
        # Control-flow edges include explicit transitions plus dependency edges
        # (a dependency succeeding may make its dependent node eligible).
        edges = {n.id: [transition_target(t) for t in n.transitions.values() if transition_target(t) in id_set] for n in nodes}
        for child in nodes:
            for dep in child.depends_on:
                edges[dep].append(child.id)
        by_id = {n.id: n for n in nodes}
        visiting: set[str] = set()
        visited: set[str] = set()

        def dfs(node_id: str, stack: list[str]) -> None:
            if node_id in visiting:
                idx = stack.index(node_id)
                cycle = stack[idx:] + [node_id]
                if any(by_id[x].max_runs == 0 for x in cycle[:-1]):
                    raise GraphValidationError(f"unbounded cycle: {' -> '.join(cycle)}")
                return
            if node_id in visited:
                return
            visiting.add(node_id)
            stack.append(node_id)
            for nxt in edges[node_id]:
                dfs(nxt, stack)
            stack.pop()
            visiting.remove(node_id)
            visited.add(node_id)

        for node_id in ids:
            dfs(node_id, [])
        # Also require that at least one terminal is reachable from a root node.
        # Reachability follows explicit transition edges plus dependency edges.
        roots = [n.id for n in nodes if not n.depends_on]
        if not roots:
            raise GraphValidationError("graph has no root node")
        reachable = set(roots)
        frontier = list(roots)
        while frontier:
            cur = frontier.pop()
            for target in edges[cur]:
                if target not in reachable:
                    reachable.add(target)
                    frontier.append(target)
        terminal_reached = any(
            transition_target(target) in TERMINALS
            for node_id in reachable
            for target in by_id[node_id].transitions.values()
        )
        if not terminal_reached:
            raise GraphValidationError("no terminal reachable from root nodes")
