import json
from datetime import date, timedelta
from pathlib import Path

from capatrail.baseline import apply_baseline, build_baseline
from capatrail.config import ScanConfig, load_config
from capatrail.manifest import build_manifest
from capatrail.render import render_sarif
from capatrail.scanner import scan_path


def test_fingerprint_is_stable_when_only_line_number_changes(tmp_path):
    root = tmp_path / 'repo'
    root.mkdir()
    p = root / 'tool.py'
    p.write_text('import os\nos.system("echo hi")\n', encoding='utf-8')
    first = scan_path(root)
    p.write_text('\n\nimport os\nos.system("echo hi")\n', encoding='utf-8')
    second = scan_path(root)
    af1 = next(f for f in first if f.rule_id == 'CT001')
    af2 = next(f for f in second if f.rule_id == 'CT001')
    assert af1.line != af2.line
    assert af1.fingerprint == af2.fingerprint


def test_sarif_contains_rule_metadata_and_stable_partial_fingerprint(tmp_path):
    p = tmp_path / 'x.py'
    p.write_text('import os\nos.system("echo hi")\n', encoding='utf-8')
    manifest = build_manifest(str(tmp_path), scan_path(tmp_path))
    sarif = json.loads(render_sarif(manifest))
    result = next(r for r in sarif['runs'][0]['results'] if r['ruleId'] == 'CT001')
    rule = next(r for r in sarif['runs'][0]['tool']['driver']['rules'] if r['id'] == 'CT001')
    assert result['partialFingerprints']['capatrail/v1']
    assert rule['helpUri'].startswith('https://')
    assert any(tag.startswith('CWE-') for tag in rule['properties']['tags'])


def test_unexpired_baseline_suppresses_exact_finding_but_expired_does_not(tmp_path):
    p = tmp_path / 'x.py'
    p.write_text('import os\nos.system("echo hi")\n', encoding='utf-8')
    findings = scan_path(tmp_path)
    af = next(f for f in findings if f.rule_id == 'CT001')
    future = (date.today() + timedelta(days=5)).isoformat()
    past = (date.today() - timedelta(days=1)).isoformat()
    active = {'version': 1, 'entries': [{'fingerprint': af.fingerprint, 'expires': future, 'reason': 'accepted for migration'}]}
    expired = {'version': 1, 'entries': [{'fingerprint': af.fingerprint, 'expires': past, 'reason': 'old exception'}]}
    kept, suppressed = apply_baseline(findings, active)
    assert af not in kept
    assert [x['finding'].fingerprint for x in suppressed] == [af.fingerprint]
    kept2, suppressed2 = apply_baseline(findings, expired)
    assert af in kept2
    assert suppressed2 == []


def test_build_baseline_emits_expiring_entries(tmp_path):
    p = tmp_path / 'x.py'
    p.write_text('import os\nos.system("echo hi")\n', encoding='utf-8')
    findings = scan_path(tmp_path)
    baseline = build_baseline(findings, expires_days=30, reason='legacy')
    assert baseline['version'] == 1
    assert baseline['entries']
    assert baseline['entries'][0]['reason'] == 'legacy'
    assert baseline['entries'][0]['expires']


def test_config_ignores_globs_and_disables_rules(tmp_path):
    root = tmp_path / 'repo'
    root.mkdir()
    (root / 'keep.py').write_text('import os\nos.system("echo hi")\n', encoding='utf-8')
    vendor = root / 'vendor'
    vendor.mkdir()
    (vendor / 'bad.py').write_text('api_key = "123456789-secret"\n', encoding='utf-8')
    cfg_path = root / '.capatrail.json'
    cfg_path.write_text(json.dumps({'ignore': ['vendor/**'], 'disabled_rules': ['CT001']}), encoding='utf-8')
    config = load_config(cfg_path)
    assert scan_path(root, config=config) == []


def test_python_ast_distinguishes_builtin_exec_from_method_exec(tmp_path):
    p = tmp_path / 'x.py'
    p.write_text('regex.exec(value)\nexec(payload)\n', encoding='utf-8')
    findings = scan_path(tmp_path)
    dynamic = [f for f in findings if f.rule_id == 'CT003']
    assert len(dynamic) == 1
    assert dynamic[0].evidence == 'exec(payload)'
