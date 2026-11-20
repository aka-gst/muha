from __future__ import annotations
import argparse
from pathlib import Path
import shutil
import tempfile
import zipapp


def build(output: Path) -> None:
    root = Path(__file__).resolve().parents[1]
    source = root / "src" / "capatrail"
    with tempfile.TemporaryDirectory() as td:
        app = Path(td) / "app"
        pkg = app / "capatrail"
        shutil.copytree(source, pkg, ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
        zipapp.create_archive(
            app,
            target=output,
            main="capatrail.cli:main",
            interpreter="/usr/bin/env python3",
            compressed=True,
        )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default="dist/capatrail.pyz")
    args = parser.parse_args()
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    build(output)
    print(output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
