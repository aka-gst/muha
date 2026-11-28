from __future__ import annotations

import hashlib
import json


def _canonical_json(data: dict) -> str:
    return json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def build_monitor_payload(name: str, manifest: dict, *, source_url: str | None = None) -> dict:
    if not name or not name.strip():
        raise ValueError("monitor name must be non-empty")
    findings = []
    for finding in manifest.get("findings", []):
        fingerprint = finding.get("fingerprint")
        if not fingerprint:
            continue
        findings.append({
            "fingerprint": fingerprint,
            "rule_id": finding.get("rule_id"),
            "severity": finding.get("severity"),
            "capability": finding.get("capability"),
            "cwe": finding.get("cwe"),
        })
    findings.sort(key=lambda x: (x["fingerprint"], x.get("rule_id") or ""))
    payload = {
        "version": 1,
        "name": name.strip(),
        "source_url": source_url,
        "summary": dict(manifest.get("summary", {})),
        "capabilities": dict(manifest.get("capabilities", {})),
        "findings": findings,
    }
    digest_material = dict(payload)
    digest_material.pop("source_url", None)
    payload["scan_digest"] = hashlib.sha256(_canonical_json(digest_material).encode("utf-8")).hexdigest()
    return payload


_ALLOWED_TOP_LEVEL = {"version", "name", "source_url", "scan_digest", "summary", "capabilities", "findings"}
_ALLOWED_FINDING_FIELDS = {"fingerprint", "rule_id", "severity", "capability", "cwe"}


MAX_MONITOR_NAME = 200
MAX_SOURCE_URL = 2048


def validate_monitor_payload(payload: dict) -> dict:
    if not isinstance(payload, dict):
        raise ValueError("monitor payload must be an object")
    unknown = set(payload) - _ALLOWED_TOP_LEVEL
    if unknown:
        raise ValueError(f"unknown monitor payload fields: {sorted(unknown)}")
    if payload.get("version") != 1:
        raise ValueError("monitor payload version must be 1")
    if not isinstance(payload.get("name"), str) or not payload["name"].strip():
        raise ValueError("monitor payload name must be non-empty")
    if len(payload["name"]) > MAX_MONITOR_NAME:
        raise ValueError(f"monitor payload name must be <= {MAX_MONITOR_NAME} characters")
    source_url = payload.get("source_url")
    if source_url is not None and not isinstance(source_url, str):
        raise ValueError("monitor payload source_url must be a string or null")
    if isinstance(source_url, str) and len(source_url) > MAX_SOURCE_URL:
        raise ValueError(f"monitor payload source_url must be <= {MAX_SOURCE_URL} characters")
    if not isinstance(payload.get("summary"), dict):
        raise ValueError("monitor payload summary must be an object")
    if not isinstance(payload.get("capabilities"), dict):
        raise ValueError("monitor payload capabilities must be an object")
    findings = payload.get("findings")
    if not isinstance(findings, list):
        raise ValueError("monitor payload findings must be a list")
    for index, finding in enumerate(findings):
        if not isinstance(finding, dict):
            raise ValueError(f"finding {index} must be an object")
        unknown_finding = set(finding) - _ALLOWED_FINDING_FIELDS
        if unknown_finding:
            raise ValueError(f"unknown finding fields: {sorted(unknown_finding)}")
        if not isinstance(finding.get("fingerprint"), str) or not finding["fingerprint"]:
            raise ValueError(f"finding {index} fingerprint must be non-empty")

    supplied_digest = payload.get("scan_digest")
    if not isinstance(supplied_digest, str) or len(supplied_digest) != 64:
        raise ValueError("monitor payload scan_digest must be a 64-character hex digest")
    digest_material = dict(payload)
    digest_material.pop("scan_digest", None)
    digest_material.pop("source_url", None)
    expected_digest = hashlib.sha256(_canonical_json(digest_material).encode("utf-8")).hexdigest()
    if supplied_digest != expected_digest:
        raise ValueError("monitor payload scan_digest does not match payload contents")
    return payload
