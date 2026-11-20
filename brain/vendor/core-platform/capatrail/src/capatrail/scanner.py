from __future__ import annotations
from dataclasses import replace
import re
from pathlib import Path
from .analyzers.python_ast import analyze_python
from .config import ScanConfig
from .fingerprints import finding_fingerprint
from .models import Finding
from .rules import RULES

_MAX_BYTES = 1_000_000
_SKIP_DIRS = {".git", ".venv", "venv", "node_modules", "dist", "build", "__pycache__"}
_SECRET_ASSIGNMENT = re.compile(r"(?i)((?:api[_-]?key|access[_-]?token|secret|password|passwd)\s*[:=]\s*['\"])[^'\"]+(['\"])")
_TOKENISH = re.compile(r"(?i)\b(?:sk-[A-Za-z0-9_-]{8,}|gh[pousr]_[A-Za-z0-9_]{8,}|AKIA[A-Z0-9]{12,})\b")
_COMPILED_RULES = [(rule, re.compile(rule.pattern, re.MULTILINE)) for rule in RULES]
_AST_RULES_FOR_PYTHON = {"CT001", "CT003"}


def _redact(text: str) -> str:
    text = _SECRET_ASSIGNMENT.sub(r"\1<redacted>\2", text)
    return _TOKENISH.sub("<redacted>", text)


def _is_probably_text(data: bytes) -> bool:
    return b"\x00" not in data[:4096]


def _iter_files(root: Path, config: ScanConfig):
    if root.is_symlink():
        return
    if root.is_file():
        if not config.ignores(root.name):
            yield root
        return
    for path in root.rglob("*"):
        if path.is_symlink() or not path.is_file():
            continue
        rel = path.relative_to(root)
        if any(part in _SKIP_DIRS for part in rel.parts[:-1]):
            continue
        if config.ignores(rel.as_posix()):
            continue
        yield path


def _finalize(finding: Finding) -> Finding:
    clean = replace(finding, evidence=_redact(finding.evidence)[:400], fingerprint="")
    return replace(clean, fingerprint=finding_fingerprint(clean))


def scan_path(
    root: str | Path,
    *,
    config: ScanConfig | None = None,
    ignore: list[str] | tuple[str, ...] | None = None,
) -> list[Finding]:
    root = Path(root)
    if config is None:
        config = ScanConfig(ignore=tuple(ignore or ()))
    elif ignore:
        config = ScanConfig(config.ignore + tuple(ignore), config.disabled_rules, config.suppressions)

    findings: list[Finding] = []
    for path in sorted(_iter_files(root, config) or []):
        try:
            if path.stat().st_size > _MAX_BYTES:
                continue
            data = path.read_bytes()
            if not _is_probably_text(data):
                continue
            text = data.decode("utf-8", errors="replace")
        except OSError:
            continue
        rel = str(path.relative_to(root)) if root.is_dir() else path.name

        if path.suffix == ".py":
            for finding in analyze_python(rel, text):
                if finding.rule_id not in config.disabled_rules:
                    findings.append(_finalize(finding))

        for lineno, line in enumerate(text.splitlines(), start=1):
            for rule, regex in _COMPILED_RULES:
                if rule.id in config.disabled_rules:
                    continue
                if path.suffix == ".py" and rule.id in _AST_RULES_FOR_PYTHON:
                    continue
                if regex.search(line):
                    findings.append(_finalize(Finding(
                        rule.id, rule.title, rule.severity, rule.capability,
                        rel, lineno, line.strip(), rule.description, rule.cwe,
                    )))
    return findings
