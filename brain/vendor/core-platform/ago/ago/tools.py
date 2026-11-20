from __future__ import annotations

import hashlib
import json
import os
import subprocess
import shutil
from dataclasses import dataclass
from pathlib import Path
from typing import Any


class CommandDenied(PermissionError):
    pass


@dataclass(frozen=True)
class CommandPolicy:
    enabled: bool = False
    allowlist: tuple[str, ...] = ()
    timeout_seconds: float = 30.0
    max_output_bytes: int = 64 * 1024
    env_allowlist: tuple[str, ...] = ('PATH', 'HOME', 'TMPDIR')


@dataclass(frozen=True)
class CommandResult:
    argv: tuple[str, ...]
    exit_code: int
    stdout: str
    stderr: str
    truncated: bool
    shell: bool = False


class CommandRunner:
    def __init__(self, policy: CommandPolicy, workspace: str | Path):
        self.policy = policy
        self.workspace = Path(workspace)
        self.workspace.mkdir(parents=True, exist_ok=True)

    def run(self, argv: list[str] | tuple[str, ...]) -> CommandResult:
        if not self.policy.enabled:
            raise CommandDenied('command execution disabled')
        if not argv:
            raise CommandDenied('empty command')
        exe_arg = str(argv[0])
        exe_name = Path(exe_arg).name
        if exe_name not in self.policy.allowlist and exe_arg not in self.policy.allowlist:
            raise CommandDenied(f'executable not allowlisted: {exe_name}')
        if Path(exe_arg).parent != Path('.') and exe_arg not in self.policy.allowlist:
            expected = shutil.which(exe_name)
            if expected is None or Path(exe_arg).resolve() != Path(expected).resolve():
                raise CommandDenied(f'executable path does not match allowlisted PATH executable: {exe_arg}')
        env = {k: os.environ[k] for k in self.policy.env_allowlist if k in os.environ}
        try:
            cp = subprocess.run(
                list(argv), cwd=self.workspace, env=env, shell=False,
                capture_output=True, timeout=self.policy.timeout_seconds,
            )
        except subprocess.TimeoutExpired as exc:
            raise TimeoutError(f'command timed out after {self.policy.timeout_seconds}s') from exc
        cap = max(0, int(self.policy.max_output_bytes))
        out_b = cp.stdout[:cap]
        err_b = cp.stderr[:cap]
        truncated = len(cp.stdout) > cap or len(cp.stderr) > cap
        return CommandResult(tuple(argv), cp.returncode,
                             out_b.decode('utf-8', errors='replace'),
                             err_b.decode('utf-8', errors='replace'), truncated, False)


@dataclass(frozen=True)
class CheckResult:
    passed: bool
    evidence: tuple[str, ...] = ()
    failures: tuple[str, ...] = ()


def run_check(spec: dict[str, Any]) -> CheckResult:
    kind = spec.get('type')
    try:
        if kind == 'contains':
            value = str(spec.get('value', ''))
            patterns = [str(x) for x in spec.get('patterns', [])]
            missing = [p for p in patterns if p not in value]
            return CheckResult(not missing,
                               tuple(p for p in patterns if p in value),
                               tuple(f'missing pattern: {p}' for p in missing))
        if kind == 'not_contains':
            value = str(spec.get('value', ''))
            patterns = [str(x) for x in spec.get('patterns', [])]
            present = [p for p in patterns if p in value]
            return CheckResult(not present, (), tuple(f'forbidden pattern present: {p}' for p in present))
        if kind == 'json_required_keys':
            raw = spec.get('value', '')
            data = json.loads(raw) if isinstance(raw, str) else raw
            if not isinstance(data, dict):
                return CheckResult(False, (), ('JSON root is not an object',))
            keys = [str(x) for x in spec.get('keys', [])]
            missing = [k for k in keys if k not in data]
            return CheckResult(not missing, tuple(k for k in keys if k in data), tuple(f'missing key: {k}' for k in missing))
        if kind == 'file_exists':
            path = Path(str(spec.get('path', '')))
            ok = path.is_file()
            return CheckResult(ok, (str(path),) if ok else (), () if ok else (f'file missing: {path}',))
        if kind == 'file_sha256':
            path = Path(str(spec.get('path', '')))
            expected = str(spec.get('sha256', '')).lower()
            if not path.is_file():
                return CheckResult(False, (), (f'file missing: {path}',))
            actual = hashlib.sha256(path.read_bytes()).hexdigest()
            ok = bool(expected) and actual == expected
            return CheckResult(ok, (actual,) if ok else (), () if ok else (f'sha256 {actual} != {expected}',))
        if kind == 'result_predicate':
            value = spec.get('value')
            path = str(spec.get('path', ''))
            current = value
            if path:
                for part in path.split('.'):
                    if isinstance(current, dict) and part in current:
                        current = current[part]
                    else:
                        return CheckResult(False, (), (f'predicate path missing: {path}',))
            expected = spec.get('equals')
            ok = current == expected
            return CheckResult(ok, (f'{path or "value"}={current!r}',) if ok else (), () if ok else (f'{path or "value"}={current!r} != {expected!r}',))
        if kind == 'artifact_constraints':
            artifacts = spec.get('value')
            if not isinstance(artifacts, list):
                return CheckResult(False, (), ('artifact value is not a list',))
            min_count = int(spec.get('min_count', 0))
            max_count = spec.get('max_count')
            failures = []
            if len(artifacts) < min_count:
                failures.append(f'artifact count {len(artifacts)} < {min_count}')
            if max_count is not None and len(artifacts) > int(max_count):
                failures.append(f'artifact count {len(artifacts)} > {int(max_count)}')
            mime_any = [str(x) for x in spec.get('mime_any', [])]
            if mime_any and not any(isinstance(a, dict) and a.get('mime') in mime_any for a in artifacts):
                failures.append(f'no artifact mime in {mime_any!r}')
            evidence = (f'artifact_count={len(artifacts)}',) if not failures else ()
            return CheckResult(not failures, evidence, tuple(failures))
        if kind == 'exit_code':
            actual = int(spec.get('actual'))
            expected = int(spec.get('expected', 0))
            ok = actual == expected
            return CheckResult(ok, (f'exit_code={actual}',) if ok else (), () if ok else (f'exit code {actual} != {expected}',))
        return CheckResult(False, (), (f'unknown check type: {kind}',))
    except Exception as exc:
        return CheckResult(False, (), (f'check error: {type(exc).__name__}: {exc}',))
