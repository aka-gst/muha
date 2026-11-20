import copy
import pytest

from capatrail.monitor import build_monitor_payload, validate_monitor_payload


def _manifest():
    return {
        "summary": {"risk_score": 10, "finding_count": 1, "capability_count": 1, "max_severity": "high"},
        "capabilities": {"shell.execute": {"count": 1, "max_severity": "high", "rules": ["CT001"]}},
        "findings": [{"fingerprint": "a" * 32, "rule_id": "CT001", "severity": "high", "capability": "shell.execute", "cwe": "CWE-78"}],
    }


def test_monitor_payload_rejects_tampering_after_digest_created():
    payload = build_monitor_payload("demo", _manifest())
    payload["summary"]["risk_score"] = 99
    with pytest.raises(ValueError, match="scan_digest"):
        validate_monitor_payload(payload)


def test_monitor_payload_rejects_unbounded_identity_fields():
    payload = build_monitor_payload("demo", _manifest())
    too_long = copy.deepcopy(payload)
    too_long["name"] = "x" * 201
    with pytest.raises(ValueError, match="name"):
        validate_monitor_payload(too_long)

    too_long_url = build_monitor_payload("demo", _manifest(), source_url="https://example.test/" + "x" * 2050)
    with pytest.raises(ValueError, match="source_url"):
        validate_monitor_payload(too_long_url)
