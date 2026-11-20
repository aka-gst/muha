from __future__ import annotations
import argparse
from pathlib import Path
import importlib.util
import sys

ROOT_DIR = Path(__file__).resolve().parents[1]
if importlib.util.find_spec("capatrail") is None:
    sys.path.insert(0, str(ROOT_DIR / "src"))
import tempfile
import time
from capatrail.scanner import scan_path


def main() -> int:
    parser = argparse.ArgumentParser(description="Synthetic CapaTrail scanner benchmark")
    parser.add_argument("--files", type=int, default=2000)
    parser.add_argument("--dangerous-every", type=int, default=25)
    args = parser.parse_args()
    if args.files <= 0 or args.dangerous_every <= 0:
        raise SystemExit("--files and --dangerous-every must be positive")

    with tempfile.TemporaryDirectory() as td:
        root = Path(td)
        safe = "def add(a, b):\n    return a + b\n"
        dangerous = "import subprocess\nsubprocess.run(['echo', 'benchmark'])\n"
        for i in range(args.files):
            (root / f"file_{i:05d}.py").write_text(
                dangerous if i % args.dangerous_every == 0 else safe,
                encoding="utf-8",
            )
        start = time.perf_counter()
        findings = scan_path(root)
        elapsed = time.perf_counter() - start
        print(f"files={args.files} findings={len(findings)} seconds={elapsed:.4f} files_per_second={args.files / max(elapsed, 1e-9):.0f}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
