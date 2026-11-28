from __future__ import annotations
import ast
from . import __init__  # noqa: F401
from ..fingerprints import finding_fingerprint
from ..models import Finding
from ..rules import RULE_BY_ID

_SUBPROCESS_CALLS = {"run", "Popen", "call", "check_output", "check_call"}


def _call_name(node: ast.expr) -> tuple[str, str] | tuple[None, None]:
    if isinstance(node, ast.Name):
        return "", node.id
    if isinstance(node, ast.Attribute) and isinstance(node.value, ast.Name):
        return node.value.id, node.attr
    return None, None


def analyze_python(path: str, text: str) -> list[Finding]:
    try:
        tree = ast.parse(text)
    except SyntaxError:
        return []

    subprocess_aliases = {"subprocess"}
    subprocess_funcs: set[str] = set()
    os_aliases = {"os"}
    os_system_names: set[str] = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                if alias.name == "subprocess":
                    subprocess_aliases.add(alias.asname or alias.name)
                if alias.name == "os":
                    os_aliases.add(alias.asname or alias.name)
        elif isinstance(node, ast.ImportFrom):
            if node.module == "subprocess":
                for alias in node.names:
                    if alias.name in _SUBPROCESS_CALLS:
                        subprocess_funcs.add(alias.asname or alias.name)
            elif node.module == "os":
                for alias in node.names:
                    if alias.name == "system":
                        os_system_names.add(alias.asname or alias.name)

    lines = text.splitlines()
    findings: list[Finding] = []
    for node in ast.walk(tree):
        if not isinstance(node, ast.Call):
            continue
        owner, name = _call_name(node.func)
        rule_id: str | None = None
        if owner == "" and name in {"eval", "exec"}:
            rule_id = "CT003"
        elif owner in subprocess_aliases and name in _SUBPROCESS_CALLS:
            rule_id = "CT001"
        elif owner == "" and name in subprocess_funcs:
            rule_id = "CT001"
        elif owner in os_aliases and name == "system":
            rule_id = "CT001"
        elif owner == "" and name in os_system_names:
            rule_id = "CT001"
        if not rule_id:
            continue
        rule = RULE_BY_ID[rule_id]
        lineno = getattr(node, "lineno", 1)
        evidence = lines[lineno - 1].strip()[:400] if 0 < lineno <= len(lines) else rule.title
        finding = Finding(rule.id, rule.title, rule.severity, rule.capability, path, lineno, evidence, rule.description, rule.cwe)
        findings.append(Finding(**{**finding.to_dict(), "fingerprint": finding_fingerprint(finding)}))
    return findings
