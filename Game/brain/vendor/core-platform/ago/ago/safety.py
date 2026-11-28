from __future__ import annotations

from pathlib import Path

PATTERNS = (
    'shell=True',
    'os.system(',
    'subprocess.Popen(',  # review direct low-level process usage
    'eval(',
    'exec(',
)


def scan_python_tree(root: str | Path) -> list[dict[str, object]]:
    root = Path(root)
    findings: list[dict[str, object]] = []
    for path in sorted(root.rglob('*.py')):
        if '__pycache__' in path.parts or path.name == 'safety.py':
            continue
        text = path.read_text(encoding='utf-8', errors='replace')
        for line_no, line in enumerate(text.splitlines(), 1):
            for pattern in PATTERNS:
                if pattern in line:
                    findings.append({'path': str(path), 'line': line_no, 'pattern': pattern, 'text': line.strip()[:300]})
    return findings


def validate_run_id(run_id: str) -> str:
    if not run_id or any(ch not in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_' for ch in run_id):
        raise ValueError('run_id must contain only letters, digits, hyphen, or underscore')
    return run_id
