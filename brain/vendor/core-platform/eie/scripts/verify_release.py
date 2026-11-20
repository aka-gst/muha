from __future__ import annotations
import hashlib,json,os,subprocess,sys,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
ENV={**os.environ,'PYTHONPATH':str(ROOT/'src')}

def run(cmd):
    print('+',' '.join(map(str,cmd)))
    subprocess.run(cmd,cwd=ROOT,env=ENV,check=True)

def demo_digest():
    with tempfile.TemporaryDirectory() as d:
        db=Path(d)/'demo.db'
        out=subprocess.check_output([sys.executable,'-m','eie','demo','--db',str(db),'--corpus',str(ROOT/'examples/demo_corpus.json')],cwd=ROOT,env=ENV,text=True)
        return json.loads(out)['digest']

def main():
    run([sys.executable,'-m','unittest','discover','-s','tests','-v'])
    run([sys.executable,'-m','compileall','-q','src','tests','scripts'])
    run([sys.executable,'scripts/safety_scan.py'])
    a=demo_digest(); b=demo_digest()
    if a!=b: raise SystemExit(f'nondeterministic demo: {a} != {b}')
    print('DEMO_DIGEST',a)
    print('VERIFY_RELEASE_PASS')
if __name__=='__main__': main()
