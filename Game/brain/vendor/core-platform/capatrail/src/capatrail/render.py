from __future__ import annotations
import json
from . import __version__
from .rules import RULE_BY_ID


def render_json(data: dict) -> str:
    return json.dumps(data, indent=2, ensure_ascii=False, sort_keys=True)


def render_manifest_markdown(manifest: dict) -> str:
    s = manifest["summary"]
    lines = [
        "# CapaTrail Capability Report", "",
        f"**Target:** `{manifest['target']}`  ",
        f"**Risk score:** {s['risk_score']}/100  ",
        f"**Max severity:** {s['max_severity']}  ",
        f"**Findings:** {s['finding_count']} across {s['capability_count']} capabilities  ",
        f"**Suppressed:** {s.get('suppressed_count', 0)}", "",
        "## Capabilities", "",
        "| Capability | Severity | Count | Rules |", "|---|---:|---:|---|",
    ]
    for name, meta in manifest.get("capabilities", {}).items():
        lines.append(f"| `{name}` | {meta['max_severity']} | {meta['count']} | {', '.join(meta['rules'])} |")
    if not manifest.get("capabilities"):
        lines.append("| _none detected_ | - | 0 | - |")
    lines += ["", "## Findings", ""]
    for f in manifest.get("findings", []):
        lines.append(f"- **{f['severity'].upper()} {f['rule_id']}** `{f['capability']}` — `{f['path']}:{f['line']}` — {f['description']}  ")
        lines.append(f"  `{f['evidence'].replace('`', '\\`')}`")
    if not manifest.get("findings"):
        lines.append("No configured high-signal patterns were detected. This is not a guarantee of safety.")
    return "\n".join(lines) + "\n"


def render_diff_markdown(diff: dict) -> str:
    lines = ["# CapaTrail Capability Diff", ""]
    for key, title in [("introduced", "Introduced"), ("removed", "Removed"), ("severity_increased", "Severity increased"), ("count_increased", "Count increased")]:
        lines += [f"## {title}", ""]
        vals = diff.get(key, [])
        lines += [f"- `{v}`" for v in vals] if vals else ["- None"]
        lines.append("")
    return "\n".join(lines)


def render_sarif(manifest: dict) -> str:
    level = {"info": "note", "low": "note", "medium": "warning", "high": "error", "critical": "error"}
    rules: dict[str, dict] = {}
    results = []
    for finding in manifest.get("findings", []):
        rid = finding["rule_id"]
        rule_meta = RULE_BY_ID.get(rid)
        cwe = finding.get("cwe") or (rule_meta.cwe if rule_meta else None)
        tags = ["security", "agent-capability", finding["capability"]]
        if cwe:
            tags.append(cwe)
        rules.setdefault(rid, {
            "id": rid,
            "name": finding["title"],
            "shortDescription": {"text": finding["description"]},
            "helpUri": rule_meta.help_uri if rule_meta else "https://cwe.mitre.org/",
            "properties": {"tags": tags},
        })
        result = {
            "ruleId": rid,
            "level": level.get(finding["severity"], "warning"),
            "message": {"text": f"{finding['description']} Capability: {finding['capability']}."},
            "locations": [{"physicalLocation": {"artifactLocation": {"uri": finding["path"]}, "region": {"startLine": finding["line"]}}}],
            "properties": {"severity": finding["severity"], "capability": finding["capability"]},
        }
        if finding.get("fingerprint"):
            result["partialFingerprints"] = {"capatrail/v1": finding["fingerprint"]}
        results.append(result)
    doc = {
        "$schema": "https://json.schemastore.org/sarif-2.1.0.json",
        "version": "2.1.0",
        "runs": [{"tool": {"driver": {"name": "CapaTrail", "version": __version__, "rules": [rules[k] for k in sorted(rules)]}}, "results": results}],
    }
    return json.dumps(doc, indent=2, ensure_ascii=False, sort_keys=True)


def render_catalog_html(catalog: dict) -> str:
    from html import escape

    rows = []
    for target in catalog.get("targets", []):
        summary = target.get("summary", {})
        capabilities = target.get("capabilities", {})
        cap_text = ", ".join(sorted(capabilities)) or "none detected"
        rows.append(
            "<tr>"
            f"<td><strong>{escape(str(target.get('name', '')))}</strong></td>"
            f"<td>{int(summary.get('risk_score', 0))}/100</td>"
            f"<td>{escape(str(summary.get('max_severity', 'info')))}</td>"
            f"<td>{int(summary.get('finding_count', 0))}</td>"
            f"<td>{escape(cap_text)}</td>"
            "</tr>"
        )
    body = "\n".join(rows) or '<tr><td colspan="5">No watched targets yet.</td></tr>'
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>CapaTrail Capability Catalog</title>
<style>body{{font-family:system-ui,sans-serif;max-width:1100px;margin:40px auto;padding:0 20px;line-height:1.5}}table{{border-collapse:collapse;width:100%}}th,td{{border-bottom:1px solid #ddd;padding:10px;text-align:left;vertical-align:top}}</style>
</head><body><h1>CapaTrail Capability Catalog</h1>
<p>Privacy-safe latest capability summaries. Source evidence and finding bodies are intentionally excluded.</p>
<table><thead><tr><th>Target</th><th>Risk</th><th>Max severity</th><th>Findings</th><th>Capabilities</th></tr></thead><tbody>
{body}
</tbody></table><p><small>Generated by CapaTrail {escape(__version__)}</small></p></body></html>
"""
