import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from pathlib import Path
from ago.safety import scan_python_tree

findings = scan_python_tree(Path('ago'))
if findings:
    for f in findings:
        print(f"{f['path']}:{f['line']}: {f['pattern']} :: {f['text']}")
    raise SystemExit(1)
print('SAFETY PASS: no forbidden process/eval primitives in ago/')
