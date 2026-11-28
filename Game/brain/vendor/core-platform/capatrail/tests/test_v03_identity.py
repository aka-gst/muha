import json
from capatrail.models import Finding
from capatrail.fingerprints import finding_fingerprint
from capatrail.render import render_sarif


def test_fingerprint_is_stable_across_line_moves():
    a = Finding("CT003", "Dynamic code execution", "critical", "shell.execute", "tool.py", 10, "exec(payload)", "Executes dynamically constructed code.")
    b = Finding("CT003", "Dynamic code execution", "critical", "shell.execute", "tool.py", 200, "exec(payload)", "Executes dynamically constructed code.")
    assert finding_fingerprint(a) == finding_fingerprint(b)


def test_fingerprint_changes_when_security_meaning_changes():
    a = Finding("CT003", "Dynamic code execution", "critical", "shell.execute", "tool.py", 10, "exec(payload)", "d")
    b = Finding("CT001", "Shell command execution", "high", "shell.execute", "tool.py", 10, "subprocess.run(cmd)", "d")
    assert finding_fingerprint(a) != finding_fingerprint(b)


def test_sarif_has_fingerprint_and_cwe_metadata():
    manifest = {
        "findings": [{
            "rule_id": "CT003", "title": "Dynamic code execution", "severity": "critical",
            "capability": "shell.execute", "path": "tool.py", "line": 2,
            "evidence": "exec(payload)", "description": "Executes dynamically constructed code.",
            "fingerprint": "abc123", "cwe": "CWE-95"
        }]
    }
    sarif = json.loads(render_sarif(manifest))
    result = sarif["runs"][0]["results"][0]
    rule = sarif["runs"][0]["tool"]["driver"]["rules"][0]
    assert result["partialFingerprints"]["capatrail/v1"] == "abc123"
    assert "CWE-95" in rule["properties"]["tags"]


def test_regex_findings_carry_cwe_metadata(tmp_path):
    from capatrail.scanner import scan_path

    p = tmp_path / "tool.py"
    p.write_text('TOKEN = os.getenv("OPENAI_API_KEY")\n', encoding="utf-8")
    findings = scan_path(tmp_path)
    target = next(f for f in findings if f.rule_id == "CT008")
    assert target.cwe == "CWE-522"
