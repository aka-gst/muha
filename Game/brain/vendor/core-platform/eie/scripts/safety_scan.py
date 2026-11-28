from pathlib import Path
import re,sys
ROOT=Path(__file__).resolve().parents[1]
BAD_CONTENT=[
    (re.compile(r'OPENAI_API_KEY\s*=\s*["\']?sk-',re.I),'embedded OpenAI key'),
    (re.compile(r'AKIA[0-9A-Z]{16}'),'embedded AWS key'),
    (re.compile(r'BEGIN (RSA|OPENSSH|EC) PRIVATE KEY'),'private key'),
]
BAD_NAMES={'.env','id_rsa','id_ed25519'}
errors=[]
for p in ROOT.rglob('*'):
    if any(part in {'.git','__pycache__'} for part in p.parts): continue
    if p.is_file():
        if p.name in BAD_NAMES: errors.append(f'forbidden filename: {p}')
        if p.suffix.lower() in {'.py','.md','.json','.toml','.txt'}:
            text=p.read_text(errors='ignore')
            for rx,label in BAD_CONTENT:
                if rx.search(text): errors.append(f'{label}: {p}')
if errors:
    print('\n'.join(errors)); sys.exit(1)
print('SAFETY_SCAN_PASS')
