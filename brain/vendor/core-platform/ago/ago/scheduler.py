from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
import json
from pathlib import Path
from types import SimpleNamespace
from typing import Any

from .artifacts import ArtifactStore
from .contract import TaskContract
from .context import compile_context
from .capabilities import CapabilityDenied, ToolGateway
from .budget import BudgetExceeded, BudgetTracker
from .graph import GraphSpec, NodeSpec, TERMINALS
from .evidence import contract_missing_evidence, transition_requirements, transition_target, unsatisfied_requirements
from .planner import validate_child_graph
from .provider import ModelProvider, ModelRequest, ProviderError
from .repository import Repository
from .safety import validate_run_id
from .tools import CommandPolicy, CommandRunner, run_check


@dataclass(frozen=True)
class RunResult:
    run_id: str
    status: str
    outputs: dict[str, dict[str, Any]]
    run_counts: dict[str, int]
    steps: int


class Scheduler:
    def __init__(self, graph: GraphSpec, repo: Repository, provider: ModelProvider, *, state_dir: str | Path):
        self.graph = graph
        self.repo = repo
        self.provider = provider
        self.state_dir = Path(state_dir)
        self.by_id = {n.id: n for n in graph.nodes}
        self.transition_targets = {transition_target(t) for n in graph.nodes for t in n.transitions.values() if transition_target(t) not in TERMINALS}

    def run(self, run_id: str, goal: str, *, contract: TaskContract | None = None) -> RunResult:
        validate_run_id(run_id)
        if self.repo.get_run(run_id) is None:
            contract = contract or TaskContract.for_goal(goal, allowed_capabilities=(('run_command',) if self.graph.policy.allow_commands else ()))
            raw = {
                'id': self.graph.id,
                'policy': self.graph.policy.__dict__,
                'nodes': [n.__dict__ for n in self.graph.nodes],
            }
            self.repo.create_run(run_id, self.graph.id, raw, goal, status='running', task_contract=contract.to_dict())
            self.repo.append_event(run_id, 'run.started', {'goal': goal})
        else:
            row = self.repo.get_run(run_id)
            contract = TaskContract.from_dict(row.get('task_contract') or {'objective': row['goal']})
            self.repo.set_run_status(run_id, 'running')
            recovered = self.repo.recover_interrupted(run_id)
            if recovered:
                self.repo.append_event(run_id, 'run.recovered', {'interrupted_attempts': recovered})

        attempts = self.repo.list_attempts(run_id)
        outputs: dict[str, dict[str, Any]] = {}
        counts: dict[str, int] = {n.id: 0 for n in self.graph.nodes}
        statuses: dict[str, str] = {}
        latest_attempt_ids: dict[str, int] = {}
        for a in attempts:
            counts[a['node_id']] = max(counts.get(a['node_id'], 0), a['run_index'])
            statuses[a['node_id']] = a['status']
            latest_attempt_ids[a['node_id']] = a['id']
            if a['result'] is not None:
                outputs[a['node_id']] = a['result']

        active: set[str] = {
            n.id for n in self.graph.nodes
            if not n.depends_on and n.id not in self.transition_targets and counts[n.id] == 0
        }
        active.update(self.repo.get_kv(run_id, 'active_nodes', []))
        steps = int(self.repo.get_kv(run_id, 'steps', 0))
        budget = BudgetTracker(self.graph.policy, initial=self.repo.get_kv(run_id, 'budget', {}))
        artifact_store = ArtifactStore(self.state_dir)
        command_runner = CommandRunner(
            CommandPolicy(enabled=self.graph.policy.allow_commands, allowlist=self.graph.policy.command_allowlist),
            self.state_dir / 'runs' / run_id / 'workspace',
        )
        node_grants = {}
        for n in self.graph.nodes:
            grants = n.config.get('capabilities', [])
            if not isinstance(grants, list) or not all(isinstance(x, str) for x in grants):
                grants = []
            if n.kind == 'command' and 'run_command' not in grants:
                grants = [*grants, 'run_command']
            node_grants[n.id] = grants
        gateway = ToolGateway(command_runner.workspace, contract, node_grants)

        while True:
            try:
                budget.check_wall_time()
            except BudgetExceeded as exc:
                return self._budget_exhausted(run_id, exc, outputs, counts, steps)
            # Untouched DAG children become active when every dependency succeeded.
            for n in self.graph.nodes:
                if counts[n.id] == 0 and n.id not in active and n.depends_on and all(statuses.get(d) == 'succeeded' for d in n.depends_on):
                    active.add(n.id)

            # Existing waiting human gate always blocks the run until explicit decision.
            waiting = [nid for nid in sorted(active) if self.by_id[nid].kind == 'human_gate' and statuses.get(nid) == 'waiting_approval']
            if waiting:
                nid = waiting[0]
                approval = self.repo.get_latest_approval(run_id, nid)
                if approval is None:
                    self.repo.set_run_status(run_id, 'waiting_approval')
                    return RunResult(run_id, 'waiting_approval', outputs, counts, steps)
                node = self.by_id[nid]
                outcome = 'success' if approval['decision'] == 'approved' else 'rejected'
                result = {'decision': approval['decision'], 'actor': approval['actor'], 'reason': approval['reason']}
                attempt_status = 'succeeded' if outcome == 'success' else 'rejected'
                self.repo.finalize_attempt(latest_attempt_ids[nid], attempt_status, result, event_type=f'node.{attempt_status}')
                statuses[nid] = attempt_status
                outputs[nid] = result
                active.discard(nid)
                transition = node.transitions.get(outcome)
                self.repo.set_kv(run_id, 'active_nodes', sorted(active))
                target = self._gate_transition(run_id, transition)
                if target == '__EVIDENCE_FAILED__':
                    return RunResult(run_id, 'failed', outputs, counts, steps)
                if target in TERMINALS:
                    return self._finish(run_id, target, outputs, counts, steps, contract=contract)
                if target:
                    active.add(target)
                    self.repo.set_kv(run_id, 'active_nodes', sorted(active))
                continue

            ready = [
                self.by_id[nid] for nid in sorted(active)
                if (self.by_id[nid].kind == 'human_gate' and counts.get(nid, 0) == 0 and all(statuses.get(dep) == 'succeeded' for dep in self.by_id[nid].depends_on))
                or self._can_run(self.by_id[nid], counts, statuses)
            ]
            if not ready:
                self.repo.set_run_status(run_id, 'failed')
                self.repo.append_event(run_id, 'run.deadlock', {'active': sorted(active), 'statuses': statuses})
                return RunResult(run_id, 'failed', outputs, counts, steps)

            # A new human gate is processed alone: no new autonomous work starts past it.
            gate = next((n for n in ready if n.kind == 'human_gate'), None)
            if gate is not None:
                if steps >= self.graph.policy.max_steps:
                    return self._max_steps(run_id, outputs, counts, steps)
                active.discard(gate.id)
                counts[gate.id] += 1
                steps += 1
                self.repo.set_kv(run_id, 'steps', steps)
                approval = self.repo.get_latest_approval(run_id, gate.id)
                if approval is None:
                    aid = self.repo.start_attempt(run_id, gate.id, counts[gate.id], status='waiting_approval')
                    latest_attempt_ids[gate.id] = aid
                    statuses[gate.id] = 'waiting_approval'
                    active.add(gate.id)
                    self.repo.set_kv(run_id, 'active_nodes', sorted(active))
                    self.repo.set_run_status(run_id, 'waiting_approval')
                    self.repo.append_event(run_id, 'node.waiting_approval', {'node_id': gate.id, 'attempt_id': aid})
                    return RunResult(run_id, 'waiting_approval', outputs, counts, steps)
                # Pre-recorded explicit decision is consumed as a normal gate attempt.
                aid = self.repo.start_attempt(run_id, gate.id, counts[gate.id])
                latest_attempt_ids[gate.id] = aid
                outcome = 'success' if approval['decision'] == 'approved' else 'rejected'
                result = {'decision': approval['decision'], 'actor': approval['actor'], 'reason': approval['reason']}
                st = 'succeeded' if outcome == 'success' else 'rejected'
                self.repo.finalize_attempt(aid, st, result, event_type=f'node.{st}')
                statuses[gate.id] = st; outputs[gate.id] = result
                transition = gate.transitions.get(outcome)
                target = self._gate_transition(run_id, transition)
                if target == '__EVIDENCE_FAILED__':
                    return RunResult(run_id, 'failed', outputs, counts, steps)
                if target in TERMINALS:
                    return self._finish(run_id, target, outputs, counts, steps, contract=contract)
                if target: active.add(target)
                self.repo.set_kv(run_id, 'active_nodes', sorted(active))
                continue

            batch = ready[: max(1, self.graph.policy.max_parallel)]
            jobs: list[tuple[NodeSpec, int, int | None]] = []
            reservation_failure: BudgetExceeded | None = None
            for node in batch:
                if steps >= self.graph.policy.max_steps:
                    return self._max_steps(run_id, outputs, counts, steps)
                script_index: int | None = None
                if node.kind in {'model', 'planner'}:
                    try:
                        budget.before_model_call()
                        script_index = budget.state.model_calls - 1
                    except BudgetExceeded as exc:
                        reservation_failure = exc
                        break
                active.discard(node.id)
                counts[node.id] += 1
                steps += 1
                aid = self.repo.start_attempt(run_id, node.id, counts[node.id])
                latest_attempt_ids[node.id] = aid
                jobs.append((node, aid, script_index))
            self.repo.set_kv(run_id, 'steps', steps)
            self.repo.set_kv(run_id, 'active_nodes', sorted(active))
            self.repo.set_kv(run_id, 'budget', budget.snapshot())
            if reservation_failure is not None and not jobs:
                return self._budget_exhausted(run_id, reservation_failure, outputs, counts, steps)

            snapshot_outputs = dict(outputs)
            approved_skills = self.repo.list_approved_skills()

            def invoke(job):
                node, _aid, script_index = job
                try:
                    return self._execute(run_id, node, goal, snapshot_outputs, command_runner, script_index, contract, gateway, approved_skills)
                except ProviderError as exc:
                    return 'failure', {'error': exc.code, 'message': str(exc)}
                except Exception as exc:
                    return 'failure', {'error': type(exc).__name__, 'message': str(exc)}

            if len(jobs) == 1:
                executed = {jobs[0][0].id: invoke(jobs[0])}
            else:
                with ThreadPoolExecutor(max_workers=len(jobs), thread_name_prefix='ago-worker') as pool:
                    futures = {job[0].id: pool.submit(invoke, job) for job in jobs}
                    executed = {node_id: futures[node_id].result() for node_id in sorted(futures)}

            terminal_targets: list[str] = []
            budget_failure: BudgetExceeded | None = reservation_failure
            for node, aid, _script_index in jobs:  # deterministic commit order = sorted ready order
                outcome, result = executed[node.id]
                if node.kind in {'model', 'planner'} and 'model' in result:
                    usage = SimpleNamespace(
                        input_tokens=result.get('input_tokens', 0),
                        output_tokens=result.get('output_tokens', 0),
                        estimated_cost_usd=result.get('estimated_cost_usd', 0.0),
                    )
                    try:
                        budget.after_model_response(usage)
                    except BudgetExceeded as exc:
                        budget_failure = budget_failure or exc
                    self.repo.record_provider_call(
                        run_id, node.id, provider=type(self.provider).__name__, model=str(result.get('model') or 'unknown'),
                        input_tokens=int(result.get('input_tokens', 0) or 0), output_tokens=int(result.get('output_tokens', 0) or 0),
                        estimated_cost_usd=float(result.get('estimated_cost_usd', 0.0) or 0.0), latency_ms=int(result.get('latency_ms', 0) or 0),
                    )
                artifact_name = node.config.get('artifact_name')
                if artifact_name and outcome == 'success':
                    if node.kind == 'model':
                        artifact_text = str(result.get('text', ''))
                    elif node.kind == 'planner':
                        artifact_text = json.dumps(result.get('child_graph'), sort_keys=True, ensure_ascii=False, indent=2)
                    elif node.kind == 'command':
                        artifact_text = str(result.get('stdout', ''))
                    else:
                        artifact_text = json.dumps(result, sort_keys=True, ensure_ascii=False, indent=2)
                    art = artifact_store.put_text(run_id, str(artifact_name), artifact_text, producer_node=node.id, source_nodes=list(node.depends_on))
                    self.repo.register_artifact(art)
                    result = dict(result); result['artifact_digest'] = art.digest
                status = 'succeeded' if outcome == 'success' else 'failed'
                statuses[node.id] = status
                outputs[node.id] = result
                self.repo.finalize_attempt(aid, status, result, event_type=f'node.{status}')
                transition = node.transitions.get(outcome)
                target = self._gate_transition(run_id, transition)
                if target == '__EVIDENCE_FAILED__':
                    return RunResult(run_id, 'failed', outputs, counts, steps)
                if target in TERMINALS:
                    terminal_targets.append(target)
                elif target:
                    active.add(target)

            self.repo.set_kv(run_id, 'budget', budget.snapshot())
            self.repo.set_kv(run_id, 'active_nodes', sorted(active))
            if budget_failure is not None:
                return self._budget_exhausted(run_id, budget_failure, outputs, counts, steps)
            if terminal_targets:
                target = 'END_FAILURE' if 'END_FAILURE' in terminal_targets else 'END_SUCCESS'
                return self._finish(run_id, target, outputs, counts, steps, contract=contract)

    def _gate_transition(self, run_id: str, transition: Any) -> str | None:
        if transition is None:
            return None
        target = transition_target(transition)
        requirements = transition_requirements(transition)
        missing = unsatisfied_requirements(self.repo, run_id, requirements)
        if missing:
            self.repo.set_run_status(run_id, 'failed')
            self.repo.append_event(run_id, 'run.evidence_gate_failed', {'target': target, 'requirements': missing})
            self.repo.set_kv(run_id, 'active_nodes', [])
            return '__EVIDENCE_FAILED__'
        return target

    def _finish(self, run_id: str, terminal: str, outputs, counts, steps, *, contract: TaskContract | None = None) -> RunResult:
        status = 'succeeded' if terminal == 'END_SUCCESS' else 'failed'
        if status == 'succeeded' and contract is not None and contract.required_evidence:
            missing = contract_missing_evidence(self.repo, run_id, contract.required_evidence)
            if missing:
                self.repo.set_run_status(run_id, 'failed')
                self.repo.append_event(run_id, 'run.contract_evidence_missing', {'missing': missing})
                self.repo.set_kv(run_id, 'active_nodes', [])
                return RunResult(run_id, 'failed', outputs, counts, steps)
        self.repo.set_run_status(run_id, status)
        self.repo.append_event(run_id, f'run.{status}', {'steps': steps})
        self.repo.set_kv(run_id, 'active_nodes', [])
        return RunResult(run_id, status, outputs, counts, steps)

    def _max_steps(self, run_id, outputs, counts, steps) -> RunResult:
        self.repo.set_run_status(run_id, 'failed')
        self.repo.append_event(run_id, 'run.max_steps', {'max_steps': self.graph.policy.max_steps})
        return RunResult(run_id, 'failed', outputs, counts, steps)

    def _budget_exhausted(self, run_id, exc: BudgetExceeded, outputs, counts, steps) -> RunResult:
        self.repo.set_run_status(run_id, 'budget_exhausted')
        self.repo.append_event(run_id, 'run.budget_exhausted', {'dimension': exc.dimension, 'limit': exc.limit, 'actual': exc.actual})
        return RunResult(run_id, 'budget_exhausted', outputs, counts, steps)

    def _can_run(self, node: NodeSpec, counts: dict[str, int], statuses: dict[str, str]) -> bool:
        if node.max_runs != 0 and counts.get(node.id, 0) >= node.max_runs:
            return False
        return all(statuses.get(dep) == 'succeeded' for dep in node.depends_on)

    def _execute(self, run_id: str, node: NodeSpec, goal: str, outputs: dict[str, dict[str, Any]], command_runner: CommandRunner,
                 script_index: int | None, contract: TaskContract, gateway: ToolGateway, approved_skills: list[dict[str, Any]] | None = None) -> tuple[str, dict[str, Any]]:
        if node.kind in {'model', 'planner'}:
            prompt = str(node.input.get('prompt', '')).replace('${goal}', goal)
            context = compile_context(contract, node, outputs, skills=approved_skills or [])
            prompt += "\n\nAGO_CONTEXT_JSON:\n" + json.dumps(context, sort_keys=True, ensure_ascii=False, default=str)
            metadata = {'node_id': node.id}
            if script_index is not None:
                metadata['script_index'] = script_index
            json_schema = None
            if node.kind == 'planner':
                json_schema = {
                    'type': 'object',
                    'properties': {'id': {'type': 'string'}, 'policy': {'type': 'object'}, 'nodes': {'type': 'array'}},
                    'required': ['id', 'nodes'],
                }
                metadata['json_schema_strict'] = False
            elif isinstance(node.config.get('json_schema'), dict):
                json_schema = node.config['json_schema']
            response = self.provider.complete(ModelRequest(prompt=prompt, json_schema=json_schema, model=node.config.get('model'), metadata=metadata))
            if node.kind == 'planner':
                try:
                    if not isinstance(response.parsed_json, dict):
                        raise ValueError('planner response must be a graph object')
                    child = validate_child_graph(self.graph.policy, response.parsed_json)
                except Exception as exc:
                    return 'failure', {'error': 'invalid_child_graph', 'message': str(exc)}
                return 'success', {
                    'child_graph': response.parsed_json, 'graph_id': child.id, 'model': response.model,
                    'input_tokens': response.input_tokens, 'output_tokens': response.output_tokens,
                    'estimated_cost_usd': response.estimated_cost_usd, 'latency_ms': response.latency_ms,
                }
            return 'success', {
                'text': response.text, 'json': response.parsed_json, 'model': response.model,
                'input_tokens': response.input_tokens, 'output_tokens': response.output_tokens,
                'estimated_cost_usd': response.estimated_cost_usd, 'latency_ms': response.latency_ms,
            }
        if node.kind == 'command':
            try:
                gateway.require_command(node.id)
            except CapabilityDenied as exc:
                return 'failure', {'error': 'capability_denied', 'message': str(exc)}
            argv = node.input.get('argv')
            if not isinstance(argv, list) or not all(isinstance(x, str) for x in argv):
                return 'failure', {'error': 'invalid_argv'}
            r = command_runner.run(argv)
            result = {'argv': list(r.argv), 'exit_code': r.exit_code, 'stdout': r.stdout, 'stderr': r.stderr, 'truncated': r.truncated}
            return ('success' if r.exit_code == 0 else 'failure'), result
        if node.kind == 'memory_write':
            key = node.input.get('key')
            if not isinstance(key, str) or not key:
                return 'failure', {'error': 'invalid_memory_key'}
            rationale = str(node.input.get('rationale', ''))
            proposal_id = self.repo.propose_memory(
                run_id, key, node.input.get('value'), producer_node=node.id,
                source_nodes=list(node.depends_on), rationale=rationale,
            )
            return 'success', {'proposal_id': proposal_id, 'key': key, 'status': 'pending'}
        if node.kind == 'tool':
            capability = node.input.get('capability')
            path = node.input.get('path')
            try:
                if capability == 'read_file' and isinstance(path, str):
                    return 'success', {'capability': capability, 'path': path, 'text': gateway.read_text(node.id, path)}
                if capability == 'write_file' and isinstance(path, str):
                    text = str(node.input.get('text', ''))
                    target = gateway.write_text(node.id, path, text)
                    return 'success', {'capability': capability, 'path': str(target.relative_to(gateway.workspace)), 'bytes': len(text.encode())}
                return 'failure', {'error': 'invalid_tool_input'}
            except CapabilityDenied as exc:
                return 'failure', {'error': 'capability_denied', 'message': str(exc)}
            except OSError as exc:
                return 'failure', {'error': type(exc).__name__, 'message': str(exc)}
        if node.kind == 'merge':
            return 'success', {'merged': {dep: outputs[dep] for dep in sorted(node.depends_on)}}
        if node.kind == 'check':
            spec = dict(node.input)
            if spec.get('type') in {'file_exists', 'file_sha256'} and 'path' in spec:
                workspace = command_runner.workspace.resolve()
                raw_path = Path(str(spec['path']))
                candidate = (workspace / raw_path).resolve() if not raw_path.is_absolute() else raw_path.resolve()
                try:
                    candidate.relative_to(workspace)
                except ValueError:
                    return 'failure', {'passed': False, 'evidence': [], 'failures': ['file check path outside workspace']}
                spec['path'] = str(candidate)
            artifact_source = spec.pop('source', None)
            source = spec.pop('source_node', None)
            if artifact_source == 'run_artifacts':
                spec['value'] = self.repo.list_artifacts(run_id)
            if source == 'current_text':
                model_text = None
                for n in self.graph.nodes:
                    if n.kind == 'model' and n.id in outputs and isinstance(outputs[n.id].get('text'), str):
                        model_text = outputs[n.id]['text']
                spec['value'] = model_text or ''
            elif source:
                source_output = outputs.get(str(source), {})
                spec['value'] = source_output.get('text', source_output)
            check = run_check(spec)
            result = {'passed': check.passed, 'evidence': list(check.evidence), 'failures': list(check.failures)}
            return ('success' if check.passed else 'failure'), result
        raise RuntimeError(f'node kind not executable yet: {node.kind}')
