from __future__ import annotations
import argparse
import json
import os
import sys
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import Request, urlopen
from .baseline import apply_baseline, load_baseline, make_baseline
from .config import apply_suppressions, load_config
from .scanner import scan_path
from .manifest import build_manifest
from .policy import evaluate_policy, load_policy
from .diffing import diff_manifests
from .render import render_json, render_manifest_markdown, render_diff_markdown, render_sarif, render_catalog_html
from .history import HistoryStore
from .monitor import build_monitor_payload


def _emit(text: str, output: str | None) -> None:
    if output:
        Path(output).write_text(text, encoding="utf-8")
    else:
        print(text, end="" if text.endswith("\n") else "\n")


def _discover_config(path: Path, explicit: str | None):
    if explicit:
        return load_config(explicit)
    base = path if path.is_dir() else path.parent
    candidate = base / ".capatrail.json"
    return load_config(candidate) if candidate.is_file() else load_config(None)


def _manifest_for(path: str, *, config_path: str | None = None, baseline_path: str | None = None) -> dict:
    p = Path(path)
    if not p.exists():
        raise FileNotFoundError(path)
    cfg = _discover_config(p, config_path)
    findings = scan_path(p, config=cfg)
    findings, suppressed_cfg = apply_suppressions(findings, cfg)
    suppressed = list(suppressed_cfg)
    if baseline_path:
        findings, suppressed_baseline = apply_baseline(findings, load_baseline(baseline_path))
        suppressed.extend(suppressed_baseline)
    return build_manifest(str(p), findings, suppressed=suppressed)


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="capatrail", description="Inventory capabilities of AI agents, skills and MCP servers")
    p.add_argument("--version", action="version", version="capatrail " + __import__("capatrail").__version__)
    sub = p.add_subparsers(dest="command", required=True)

    for name, help_text in [("scan", "scan source and emit a capability manifest"), ("check", "scan source and enforce a policy")]:
        cmd = sub.add_parser(name, help=help_text)
        cmd.add_argument("path")
        cmd.add_argument("--policy")
        cmd.add_argument("--config")
        cmd.add_argument("--baseline")
        cmd.add_argument("--format", choices=["json", "md", "sarif"], default="md")
        cmd.add_argument("--output")

    baseline = sub.add_parser("baseline", help="create a fingerprint baseline for current findings")
    baseline.add_argument("path")
    baseline.add_argument("--config")
    baseline.add_argument("--output", required=True)

    diff = sub.add_parser("diff", help="compare two JSON manifests")
    diff.add_argument("old_manifest")
    diff.add_argument("new_manifest")
    diff.add_argument("--format", choices=["json", "md"], default="md")
    diff.add_argument("--output")
    diff.add_argument("--fail-on-new-high", action="store_true")
    diff.add_argument("--fail-on-risk-increase", action="store_true")

    watch = sub.add_parser("watch", help="scan, store history, and diff against the previous scan")
    watch.add_argument("path")
    watch.add_argument("--db", required=True)
    watch.add_argument("--name")
    watch.add_argument("--source-url")
    watch.add_argument("--config")
    watch.add_argument("--baseline")
    watch.add_argument("--format", choices=["json", "md"], default="md")
    watch.add_argument("--output")
    watch.add_argument("--fail-on-new-high", action="store_true")
    watch.add_argument("--fail-on-risk-increase", action="store_true")

    history = sub.add_parser("history", help="list stored scan summaries for a target")
    history.add_argument("--db", required=True)
    history.add_argument("--name", required=True)
    history.add_argument("--limit", type=int, default=20)
    history.add_argument("--output")

    prune = sub.add_parser("prune", help="preview or apply retention to stored scan history")
    prune.add_argument("--db", required=True)
    prune.add_argument("--keep-latest", type=int, default=30)
    prune.add_argument("--name")
    prune.add_argument("--apply", action="store_true", help="delete old snapshots; without this flag the command is a dry run")
    prune.add_argument("--output")

    catalog = sub.add_parser("catalog", help="export privacy-safe latest summaries for all watched targets")
    catalog.add_argument("--db", required=True)
    catalog.add_argument("--format", choices=["json", "html"], default="json")
    catalog.add_argument("--output")

    monitor = sub.add_parser("monitor-payload", help="scan and emit a privacy-preserving payload for hosted monitoring")
    monitor.add_argument("path")
    monitor.add_argument("--name", required=True)
    monitor.add_argument("--source-url")
    monitor.add_argument("--config")
    monitor.add_argument("--baseline")
    monitor.add_argument("--output")

    push = sub.add_parser("push", help="scan locally and send only a privacy-preserving payload to hosted monitoring")
    push.add_argument("path")
    push.add_argument("--name", required=True)
    push.add_argument("--source-url")
    push.add_argument("--endpoint", required=True)
    push.add_argument("--token-env", default="CAPATRAIL_API_KEY")
    push.add_argument("--config")
    push.add_argument("--baseline")
    push.add_argument("--allow-http", action="store_true")
    push.add_argument("--output")
    push.add_argument("--fail-on-new-high", action="store_true")
    push.add_argument("--fail-on-risk-increase", action="store_true")
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        if args.command == "baseline":
            p = Path(args.path)
            if not p.exists():
                raise FileNotFoundError(args.path)
            cfg = _discover_config(p, args.config)
            findings = scan_path(p, config=cfg)
            findings, _ = apply_suppressions(findings, cfg)
            _emit(render_json(make_baseline(findings)), args.output)
            return 0

        if args.command == "history":
            _emit(render_json({"name": args.name, "scans": HistoryStore(args.db).list_scans(args.name, limit=args.limit)}), args.output)
            return 0

        if args.command == "prune":
            result = HistoryStore(args.db).prune(keep_latest=args.keep_latest, name=args.name, apply=args.apply)
            _emit(render_json(result), args.output)
            return 0

        if args.command == "catalog":
            catalog_data = HistoryStore(args.db).catalog()
            _emit(render_catalog_html(catalog_data) if args.format == "html" else render_json(catalog_data), args.output)
            return 0

        if args.command == "monitor-payload":
            manifest = _manifest_for(args.path, config_path=args.config, baseline_path=args.baseline)
            _emit(render_json(build_monitor_payload(args.name, manifest, source_url=args.source_url)), args.output)
            return 0

        if args.command == "push":
            endpoint = args.endpoint.rstrip("/")
            parsed = urlparse(endpoint)
            if parsed.scheme != "https" and not (args.allow_http and parsed.scheme == "http"):
                raise ValueError("hosted endpoint must use HTTPS; use --allow-http only for trusted local development")
            token = os.environ.get(args.token_env, "")
            if not token:
                raise ValueError(f"environment variable {args.token_env} must be set")
            manifest = _manifest_for(args.path, config_path=args.config, baseline_path=args.baseline)
            payload = build_monitor_payload(args.name, manifest, source_url=args.source_url)
            raw = json.dumps(payload, ensure_ascii=False, sort_keys=True).encode("utf-8")
            request = Request(
                endpoint + "/v1/scans",
                data=raw,
                headers={
                    "Authorization": f"Bearer {token}",
                    "Content-Type": "application/json",
                    "User-Agent": "CapaTrail/" + __import__("capatrail").__version__,
                },
                method="POST",
            )
            with urlopen(request, timeout=30) as response:
                result = json.loads(response.read().decode("utf-8"))
            _emit(render_json(result), args.output)
            diff = result.get("diff") or {}
            if args.fail_on_new_high and diff.get("introduced_dangerous"):
                return 2
            if args.fail_on_risk_increase and (diff.get("introduced_dangerous") or diff.get("dangerous_escalations")):
                return 2
            return 0

        if args.command == "watch":
            manifest = _manifest_for(args.path, config_path=args.config, baseline_path=args.baseline)
            name = args.name or Path(args.path).resolve().name
            result = HistoryStore(args.db).record(name, manifest, source_url=args.source_url)
            if args.format == "json":
                text = render_json(result)
            else:
                lines = ["# CapaTrail Watch", "", f"**Target:** `{name}`  ", f"**Stored:** {str(result['stored']).lower()}  ", f"**Risk:** {result['summary'].get('risk_score', 0)}/100", ""]
                if result["diff"] is None:
                    lines += ["First recorded scan; no previous snapshot to compare.", ""]
                else:
                    lines.append(render_diff_markdown(result["diff"]).rstrip())
                text = "\n".join(lines) + "\n"
            _emit(text, args.output)
            diff = result.get("diff") or {}
            if args.fail_on_new_high and diff.get("introduced_dangerous"):
                return 2
            if args.fail_on_risk_increase and (diff.get("introduced_dangerous") or diff.get("dangerous_escalations")):
                return 2
            return 0

        if args.command in {"scan", "check"}:
            manifest = _manifest_for(args.path, config_path=args.config, baseline_path=args.baseline)
            if args.command == "scan" and args.policy:
                manifest["policy"] = evaluate_policy(manifest, load_policy(args.policy))
            text = render_json(manifest) if args.format == "json" else render_sarif(manifest) if args.format == "sarif" else render_manifest_markdown(manifest)
            _emit(text, args.output)
            if args.command == "check":
                decision = evaluate_policy(manifest, load_policy(args.policy))
                if not decision["passed"]:
                    return 2
            return 0

        old = json.loads(Path(args.old_manifest).read_text(encoding="utf-8"))
        new = json.loads(Path(args.new_manifest).read_text(encoding="utf-8"))
        result = diff_manifests(old, new)
        text = render_json(result) if args.format == "json" else render_diff_markdown(result)
        _emit(text, args.output)
        if args.fail_on_new_high and result["introduced_dangerous"]:
            return 2
        if args.fail_on_risk_increase and (result["introduced_dangerous"] or result["dangerous_escalations"]):
            return 2
        return 0
    except (OSError, json.JSONDecodeError, KeyError, ValueError) as exc:
        print(f"capatrail: error: {exc}", file=sys.stderr)
        return 1
