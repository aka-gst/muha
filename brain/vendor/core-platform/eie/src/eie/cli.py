from __future__ import annotations
import argparse,json
from pathlib import Path
from .contracts import SourceRecord
from .normalize import canonicalize_url,stable_id
from .claims import extract_structured_claims
from .store import EIEStore
from .engine import EvidenceIntelligenceEngine
from .replay import semantic_digest
from .adapters import JsonCorpusAdapter
from .export import to_foundry_signal


def _load_corpus(path: str):
    return JsonCorpusAdapter(path).collect()


def run_demo(db_path: str, corpus: str):
    p=Path(db_path)
    if p.exists(): p.unlink()
    store=EIEStore(str(p))
    try:
        sources,claims=_load_corpus(corpus)
        result=EvidenceIntelligenceEngine(store).ingest(sources,claims)
        pack=EvidenceIntelligenceEngine(store).pack('agent evidence intelligence',risk=0.45)
        return {'status':'ok','sources':len(result['sources']),'claims':len(result['claims']),'events':len(result['events']),'harness_mode':pack.harness_mode,'provenance_complete':pack.provenance_complete,'digest':semantic_digest(store)}
    finally: store.close()


def build_parser():
    p=argparse.ArgumentParser(prog='eie',description='Evidence Intelligence Engine')
    sub=p.add_subparsers(dest='cmd',required=True)
    d=sub.add_parser('demo'); d.add_argument('--db',default='eie-demo.db'); d.add_argument('--corpus',default='examples/demo_corpus.json')
    i=sub.add_parser('ingest'); i.add_argument('corpus'); i.add_argument('--db',default='eie.db')
    k=sub.add_parser('pack'); k.add_argument('--db',default='eie.db'); k.add_argument('--topic',default='all'); k.add_argument('--risk',type=float,default=0.2)
    g=sub.add_parser('digest'); g.add_argument('--db',default='eie.db')
    f=sub.add_parser('foundry-signal'); f.add_argument('--db',default='eie.db'); f.add_argument('--topic',default='all'); f.add_argument('--risk',type=float,default=.2)
    return p


def main(argv=None):
    args=build_parser().parse_args(argv)
    if args.cmd=='demo':
        result=run_demo(args.db,args.corpus); print(json.dumps(result,sort_keys=True,indent=2)); return result
    store=EIEStore(args.db)
    try:
        if args.cmd=='ingest':
            sources,claims=_load_corpus(args.corpus); r=EvidenceIntelligenceEngine(store).ingest(sources,claims); result={'sources':len(r['sources']),'claims':len(r['claims']),'events':len(r['events'])}
        elif args.cmd=='pack': result=EvidenceIntelligenceEngine(store).pack(args.topic,risk=args.risk).to_dict()
        elif args.cmd=='foundry-signal': result=to_foundry_signal(EvidenceIntelligenceEngine(store).pack(args.topic,risk=args.risk))
        else: result={'digest':semantic_digest(store)}
        print(json.dumps(result,sort_keys=True,indent=2)); return result
    finally: store.close()
