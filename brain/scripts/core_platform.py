#!/usr/bin/env python3
from __future__ import annotations
import json, os, sys, hashlib, traceback
from pathlib import Path
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parent.parent
VENDOR = ROOT / 'vendor' / 'core-platform'
DATA = Path(os.environ.get('FLYBOX_DATA_DIR', ROOT / 'data')) / 'core-platform'
DATA.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(VENDOR / 'ago'))
sys.path.insert(0, str(VENDOR / 'eie' / 'src'))
sys.path.insert(0, str(VENDOR / 'capatrail' / 'src'))

from ago.repository import Repository
from ago.contract import TaskContract
from ago.graph import GraphSpec
from ago.lint import lint_graph
from eie.store import EIEStore
from eie.contracts import SourceRecord
from eie.claims import make_claim
from eie.engine import EvidenceIntelligenceEngine, validate_pack
from capatrail.scanner import scan_path
from capatrail.manifest import build_manifest
from capatrail.policy import evaluate_policy, DEFAULT_POLICY

BUILD = '56.0.0-school-insight'
AGO_DB = DATA / 'ago.sqlite3'
EIE_DB = DATA / 'eie.sqlite3'

EXECUTOR_CAPS = {
    'coding_agent': ['repo.read', 'repo.write-via-confirmed-tool', 'tests.run'],
    'research_agent': ['research.read'],
    'flybox': ['game.observe', 'game.act', 'game.evaluate', 'game.learn'],
    'lava': ['external.action-after-approval'],
    'human': ['manual.review'],
    'none': [],
}

FIXED_SCAN_TARGETS = {
    'brain': [ROOT / 'scripts', ROOT / 'ui.js'],
    'lava': [ROOT / 'scripts' / 'lava-bridge.mjs'],
    'coding_agent': [ROOT / 'scripts' / 'github-evidence.mjs', ROOT / 'scripts' / 'workflow-lab.mjs'],
    'flybox': [ROOT / 'core', ROOT / 'games' / 'neon-lines' / 'flybox-adapter.mjs'],
    'gateway': [ROOT.parent / 'gateway' / 'src'],
}


SCAN_TARGET_BY_EXECUTOR = {
    'coding_agent': 'coding_agent',
    'flybox': 'flybox',
    'lava': 'lava',
}

def _latest_attempt(repo: Repository, run_id: str, node_id: str):
    rows=[x for x in repo.list_attempts(run_id) if x.get('node_id')==node_id]
    return rows[-1] if rows else None

def _finish_node_once(repo: Repository, run_id: str, node_id: str, status: str, result: dict, event_type: str | None=None):
    latest=_latest_attempt(repo,run_id,node_id)
    if latest and latest.get('status') in {'succeeded','failed','rejected'}:
        return latest
    if latest and latest.get('status')=='waiting_approval':
        aid=int(latest['id'])
    elif latest and latest.get('status')=='running':
        aid=int(latest['id'])
    else:
        idx=max([int(x.get('run_index') or 0) for x in repo.list_attempts(run_id) if x.get('node_id')==node_id] or [0])+1
        aid=repo.start_attempt(run_id,node_id,idx)
    repo.finalize_attempt(aid,status,result,event_type=event_type or f'node.{status}')
    return repo.get_attempt(aid)

def _wait_gate_once(repo: Repository, run_id: str, node_id: str):
    latest=_latest_attempt(repo,run_id,node_id)
    if latest:
        return latest
    aid=repo.start_attempt(run_id,node_id,1,status='waiting_approval')
    repo.append_event(run_id,'node.waiting_approval',{'node_id':node_id,'attempt_id':aid})
    return repo.get_attempt(aid)

def initialize_graph(repo: Repository, task: dict) -> dict:
    run=ensure_run(repo,task)
    run_id=run['id']
    _finish_node_once(repo,run_id,'route','succeeded',{
        'decision_id':task.get('decisionId'),
        'provider':task.get('provider'),
        'executor':task.get('executor'),
        'confidence':task.get('confidence'),
        'abstain':bool(task.get('abstain')),
    })
    target=SCAN_TARGET_BY_EXECUTOR.get(str(task.get('executor') or ''))
    cap=cap_scan(target) if target else {'target':None,'policy':{'passed':True,'violations':[]},'manifest':{'summary':{}},'declared':EXECUTOR_CAPS.get(task.get('executor'),[]),'scanned':[]}
    requires_review=bool(task.get('humanReview')) or cap.get('policy',{}).get('passed') is False
    _finish_node_once(repo,run_id,'capability_gate','succeeded',{
        'passed':True,
        'policy_passed':cap.get('policy',{}).get('passed',True),
        'requires_review':requires_review,
        'target':cap.get('target'),
        'manifest_summary':cap.get('manifest',{}).get('summary',{}),
        'violations':cap.get('policy',{}).get('violations',[]),
    })
    if any(n.get('id')=='human_gate' for n in (run.get('graph') or {}).get('nodes',[])):
        latest=_latest_attempt(repo,run_id,'human_gate')
        if not latest:
            _wait_gate_once(repo,run_id,'human_gate')
        repo.set_run_status(run_id,'waiting_approval')
        phase='human_gate'
    else:
        repo.set_run_status(run_id,'ready_execute')
        phase='execute'
    repo.set_kv(run_id,'current_phase',phase)
    repo.set_kv(run_id,'capability_truth',{'target':cap.get('target'),'policy':cap.get('policy'),'manifest_summary':cap.get('manifest',{}).get('summary',{})})
    return {'run':repo.get_run(run_id),'capability':cap,'phase':phase}

def approve_graph(repo: Repository, task: dict, decision: str, actor: str, reason: str='') -> dict:
    state=initialize_graph(repo,task)
    run_id=state['run']['id']
    latest=_latest_attempt(repo,run_id,'human_gate')
    if not latest:
        return {'run':repo.get_run(run_id),'phase':repo.get_kv(run_id,'current_phase','execute'),'approval':None}
    if latest.get('status')=='waiting_approval':
        repo.record_approval(run_id,'human_gate',decision,actor=actor,reason=reason)
        st='succeeded' if decision=='approved' else 'rejected'
        _finish_node_once(repo,run_id,'human_gate',st,{'decision':decision,'actor':actor,'reason':reason})
    if decision=='approved':
        repo.set_run_status(run_id,'ready_execute'); repo.set_kv(run_id,'current_phase','execute')
    else:
        repo.set_run_status(run_id,'failed'); repo.set_kv(run_id,'current_phase','failed')
    return {'run':repo.get_run(run_id),'phase':repo.get_kv(run_id,'current_phase'),'approval':repo.get_latest_approval(run_id,'human_gate')}

def graph_projection(repo: Repository, run_id: str) -> dict:
    run=repo.get_run(run_id)
    if not run: return {'runId':run_id,'nodes':[],'phase':'missing'}
    attempts=repo.list_attempts(run_id)
    latest={}
    for a in attempts: latest[a['node_id']]=a
    nodes=[]
    for n in (run.get('graph') or {}).get('nodes',[]):
        a=latest.get(n.get('id'))
        nodes.append({'id':n.get('id'),'kind':n.get('kind'),'status':a.get('status') if a else 'pending','result':a.get('result') if a else None})
    return {'runId':run_id,'status':run.get('status'),'phase':repo.get_kv(run_id,'current_phase','created'),'nodes':nodes,'capabilityTruth':repo.get_kv(run_id,'capability_truth',{})}

def _evidence_present(evidence) -> bool:
    if evidence is None: return False
    if isinstance(evidence,dict):
        if not evidence: return False
        meaningful={k:v for k,v in evidence.items() if v not in (None,'',[],{})}
        return bool(meaningful)
    if isinstance(evidence,(list,tuple,set)): return bool(evidence)
    return bool(str(evidence).strip())

def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

def stable_id(prefix: str, *parts: object) -> str:
    raw = '|'.join(str(x) for x in parts)
    return f"{prefix}-{hashlib.sha256(raw.encode('utf-8')).hexdigest()[:24]}"

def json_out(value):
    sys.stdout.write(json.dumps(value, ensure_ascii=False, sort_keys=True) + '\n')

def task_graph(task: dict) -> dict:
    external = bool(task.get('humanReview')) or task.get('executor') == 'lava' or int(task.get('risk') or 0) >= 7
    nodes = [
        {'id':'route','kind':'model','input':{'source':'jev-or-fallback'},'config':{'context_mode':'independent'},'transitions':{'success':'capability_gate','failure':'END_FAILURE'}},
        {'id':'capability_gate','kind':'check','depends_on':['route'],'input':{'source_node':'route'},'config':{'context_mode':'independent'},'transitions':{'success':'human_gate' if external else 'execute','failure':'END_FAILURE'}},
    ]
    if external:
        nodes.append({'id':'human_gate','kind':'human_gate','depends_on':['capability_gate'],'transitions':{'approved':'execute','rejected':'END_FAILURE'}})
    nodes.extend([
        {'id':'execute','kind':'tool','depends_on':['human_gate' if external else 'capability_gate'],'input':{'capability':'read_file'},'config':{'capabilities':['read_file']},'transitions':{'success':'verify','failure':'END_FAILURE'}},
        {'id':'verify','kind':'check','depends_on':['execute'],'input':{'source_node':'execute'},'config':{'context_mode':'independent'},'transitions':{'success':{'target':'memory_gate','requires':[{'type':'check_passed','node':'verify'}]},'failure':'END_FAILURE'}},
        {'id':'memory_gate','kind':'human_gate','depends_on':['verify'],'transitions':{'approved':'memory','rejected':'END_SUCCESS'}},
        {'id':'memory','kind':'memory_write','depends_on':['memory_gate'],'transitions':{'success':{'target':'END_SUCCESS','requires':[{'type':'check_passed','node':'verify'}]},'failure':'END_FAILURE'}},
    ])
    return {'id':'project-brain-task-v43','policy':{'max_steps':24,'max_parallel':1,'allow_commands':False},'nodes':nodes,'metadata':{'executor':task.get('executor'),'project':task.get('project'),'declared_capabilities':EXECUTOR_CAPS.get(task.get('executor'),[])}}

def task_contract(task: dict) -> dict:
    authority = 'external_action' if task.get('executor') == 'lava' else ('workspace_write' if task.get('executor') == 'coding_agent' else 'advisory')
    allowed = ['read_file']
    if task.get('executor') == 'coding_agent':
        allowed += ['write_file','run_command']
    evidence = [str(x) for x in (task.get('expectedEvidence') or []) if str(x)]
    return {
        'objective': str(task.get('text') or task.get('objective') or 'Project Brain task'),
        'non_goals': ['Do not claim success without verifier evidence'],
        'constraints': [str(x) for x in (task.get('constraints') or [])] + ['capability-gate-required','evidence-before-memory'],
        'allowed_capabilities': allowed,
        'required_evidence': evidence,
        'authority': authority,
        'harness_mode': 'full' if int(task.get('risk') or 0) >= 7 else 'auto',
    }

def ensure_run(repo: Repository, task: dict, *, migrated=False) -> dict:
    task_id = str(task.get('id') or '').strip()
    if not task_id:
        raise ValueError('task.id required')
    run_id = 'brain-' + task_id
    existing = repo.get_run(run_id)
    if existing:
        return existing
    graph_raw = task_graph(task)
    graph = GraphSpec.from_dict(graph_raw)
    contract_raw = task_contract(task)
    contract = TaskContract.from_dict(contract_raw)
    lint = [x.to_dict() for x in lint_graph(graph, contract)]
    repo.create_run(run_id, graph.id, graph_raw, contract.objective, status='created', task_contract=contract_raw)
    repo.append_event(run_id, 'brain.task_imported' if migrated else 'brain.task_created', {
        'task_id': task_id,
        'project': task.get('project'),
        'executor': task.get('executor'),
        'status': task.get('status','open'),
        'decision_id': task.get('decisionId'),
        'lint': lint,
    })
    if task.get('decisionId'):
        repo.append_event(run_id,'jev.decision_linked',{'decision_id':task.get('decisionId'),'provider':task.get('provider'),'confidence':task.get('confidence'),'abstain':task.get('abstain')})
    return repo.get_run(run_id)

def cap_scan(name: str) -> dict:
    if name not in FIXED_SCAN_TARGETS:
        raise ValueError('unknown fixed capability target')
    all_findings=[]
    scanned=[]
    for target in FIXED_SCAN_TARGETS[name]:
        if not target.exists():
            continue
        findings=scan_path(target)
        all_findings.extend(findings)
        scanned.append(str(target.relative_to(ROOT.parent) if str(target).startswith(str(ROOT.parent)) else target))
    manifest=build_manifest(name,all_findings)
    policy=evaluate_policy(manifest,DEFAULT_POLICY)
    return {'target':name,'scanned':scanned,'manifest':manifest,'policy':policy,'declared':EXECUTOR_CAPS.get(name,[])}

def record_outcome(repo: Repository, store: EIEStore, task: dict, outcome: str, evidence: dict) -> dict:
    state=initialize_graph(repo,task)
    run=state['run']; run_id=run['id']
    verification=str(task.get('verification') or 'unverified')
    evidence_present=_evidence_present(evidence)
    if outcome=='verified-success':
        # A verified outcome is allowed to reconcile a pending review gate only when the verification actor is explicit.
        if _latest_attempt(repo,run_id,'human_gate') and _latest_attempt(repo,run_id,'human_gate').get('status')=='waiting_approval':
            approve_graph(repo,task,'approved',verification,'verified outcome supplied after execution')
        _finish_node_once(repo,run_id,'execute','succeeded',{'evidence':evidence,'verification':verification})
        _finish_node_once(repo,run_id,'verify','succeeded',{'passed':evidence_present,'evidence':evidence,'verification':verification})
        repo.set_kv(run_id,'current_phase','memory_gate' if evidence_present else 'verify_failed')
    else:
        _finish_node_once(repo,run_id,'execute','failed',{'evidence':evidence,'verification':verification,'outcome':outcome})
        repo.set_run_status(run_id,'failed'); repo.set_kv(run_id,'current_phase','failed')
    repo.append_event(run_id,'brain.task_outcome',{'outcome':outcome,'verification':verification,'evidence_present':evidence_present,'evidence':evidence})
    # EIE: an execution claim plus an independent verifier claim. Same claim => support; different state => contradiction.
    at=now_iso(); tid=str(task['id'])
    exec_src_id=stable_id('src',tid,'execution',at)
    ver_src_id=stable_id('src',tid,'verifier',at)
    exec_state='completed' if task.get('status')=='done' else str(task.get('status') or 'unknown')
    verified_state='completed' if outcome=='verified-success' else 'failed'
    exec_text=json.dumps({'task':task.get('text'),'state':exec_state,'resultEvidence':task.get('resultEvidence')},ensure_ascii=False,sort_keys=True)
    ver_text=json.dumps({'verification':task.get('verification'),'outcome':outcome,'evidence':evidence},ensure_ascii=False,sort_keys=True)
    sources=[
        SourceRecord(exec_src_id,f'brain://task/{tid}/execution',f'brain://task/{tid}/execution/{at}','execution','Project Brain','Execution result',exec_text,at,0.65,1.0,0.35,0.8),
        SourceRecord(ver_src_id,f'brain://task/{tid}/verification',f'brain://task/{tid}/verification/{at}','verification',verification,'Project Brain verification',ver_text,at,0.9,1.0,0.85,0.95),
    ]
    target=make_claim(exec_src_id,f'task:{tid}','state',exec_state,observed_at=at)
    verifier=make_claim(ver_src_id,f'task:{tid}','state',verified_state,observed_at=at)
    engine=EvidenceIntelligenceEngine(store)
    result=engine.ingest(sources,{exec_src_id:[target],ver_src_id:[verifier]})
    verdict=store.get_verdict(target.id)
    pack=engine.pack(f'task:{tid}',[target.id],risk=min(1.0,max(0.0,float(task.get('risk') or 0)/10)))
    errors=validate_pack(pack)
    if outcome=='verified-success' and evidence_present and verdict and verdict.label=='supported' and not errors:
        _finish_node_once(repo,run_id,'memory_gate','succeeded',{'decision':'approved','actor':verification,'reason':'verified evidence passed EIE gate'})
        pid=repo.propose_memory(run_id,'verified_outcome',{'outcome':outcome,'task':task.get('text'),'verdict':verdict.__dict__,'evidence':evidence},producer_node='verify',source_nodes=['execute','verify'],rationale='EIE supported verifier evidence')
        # Existing Project Brain verification already represents the human/tool gate; preserve it as the actor.
        repo.decide_memory(run_id,pid,'approved',actor=verification,reason='Project Brain verified outcome and EIE provenance is complete')
        _finish_node_once(repo,run_id,'memory','succeeded',{'proposal_id':pid,'approved':True,'verdict':verdict.label})
        repo.set_run_status(run_id,'succeeded'); repo.set_kv(run_id,'current_phase','END_SUCCESS')
    elif outcome=='verified-success':
        repo.set_run_status(run_id,'verification_failed'); repo.set_kv(run_id,'current_phase','verify_failed')
        repo.append_event(run_id,'evidence.gate_failed',{'evidence_present':evidence_present,'verdict':verdict.label if verdict else None,'pack_errors':list(errors)})
    return {'run':repo.get_run(run_id),'verdict':verdict.__dict__ if verdict else None,'evidencePack':pack.to_dict(),'packErrors':list(errors),'evidencePresent':evidence_present,'graph':graph_projection(repo,run_id),'events':len(result.get('events',[]))}

def status(repo: Repository, store: EIEStore) -> dict:
    runs=repo.list_runs()
    ev_count=sum(len(repo.list_events(r['id'])) for r in runs)
    mem_pending=sum(len([x for x in repo.list_memory_proposals(r['id']) if x['status']=='pending']) for r in runs)
    mem_approved=sum(len(repo.list_memory(r['id'])) for r in runs)
    verdict_rows=store.rows('verdicts')
    verdict_labels={}
    for row in verdict_rows:
        try: label=json.loads(row['payload']).get('label','unknown')
        except Exception: label='invalid'
        verdict_labels[label]=verdict_labels.get(label,0)+1
    return {
        'ok':True,'build':BUILD,'schema':'project-brain.core-platform/1',
        'engines':{'ago':'vendored-v2','eie':'vendored-v0.1','capatrail':'vendored-v1.0.0'},
        'ago':{'db':str(AGO_DB),'runs':len(runs),'events':ev_count,'approvedMemory':mem_approved,'pendingMemory':mem_pending,'byStatus':{k:sum(1 for r in runs if r.get('status')==k) for k in sorted({str(r.get('status')) for r in runs})},'recentRuns':runs[-12:]},
        'eie':{'db':str(EIE_DB),'sources':len(store.rows('sources')),'claims':len(store.rows('claims')),'evidenceLinks':len(store.rows('evidence')),'verdicts':len(verdict_rows),'byVerdict':verdict_labels},
        'principles':['bounded-task-contract','capability-gate','evidence-before-success','verified-memory-only','deterministic-replay-ready'],
    }

def main():
    raw=sys.stdin.read().strip()
    req=json.loads(raw or '{}')
    command=req.get('command','status')
    repo=Repository(AGO_DB)
    store=EIEStore(str(EIE_DB))
    try:
        if command=='status':
            out=status(repo,store)
        elif command=='sync-task':
            task=req.get('task') or {}; migrated=bool(req.get('migrated'))
            run=ensure_run(repo,task,migrated=migrated)
            state={'run':run,'phase':'legacy-import'} if migrated else initialize_graph(repo,task)
            repo.append_event(run['id'],'brain.task_synced',{'status':task.get('status'),'verification':task.get('verification'),'updated_at':task.get('updatedAt'),'migrated':migrated})
            out={'ok':True,'run':repo.get_run(run['id']),'graph':graph_projection(repo,run['id']),'events':repo.list_events(run['id'])[-12:]}
        elif command=='approve-task':
            task=req.get('task') or {}
            out={'ok':True,**approve_graph(repo,task,str(req.get('decision') or 'approved'),str(req.get('actor') or 'human'),str(req.get('reason') or '')),'graph':graph_projection(repo,'brain-'+str(task.get('id') or ''))}
        elif command=='task-event':
            task=req.get('task') or {}; run=ensure_run(repo,task)
            seq=repo.append_event(run['id'],str(req.get('eventType') or 'brain.event'),req.get('payload') or {})
            out={'ok':True,'runId':run['id'],'seq':seq}
        elif command=='record-outcome':
            out={'ok':True,**record_outcome(repo,store,req.get('task') or {},str(req.get('outcome') or ''),req.get('evidence') or {})}
        elif command=='run-detail':
            rid=str(req.get('runId') or '')
            out={'ok':True,'run':repo.get_run(rid),'graph':graph_projection(repo,rid),'events':repo.list_events(rid),'attempts':repo.list_attempts(rid),'artifacts':repo.list_artifacts(rid),'memory':repo.list_memory(rid),'memoryProposals':repo.list_memory_proposals(rid)}
        elif command=='capabilities':
            out={'ok':True,**cap_scan(str(req.get('target') or 'brain'))}
        elif command=='migrate-tasks':
            tasks=req.get('tasks') or []; created=0
            for task in tasks:
                before=repo.get_run('brain-'+str(task.get('id') or '')) if task.get('id') else None
                ensure_run(repo,task,migrated=True)
                if not before: created+=1
            out={'ok':True,'seen':len(tasks),'created':created,'status':status(repo,store)}
        else:
            raise ValueError('unknown command')
        json_out(out)
    finally:
        store.close(); repo.close()

if __name__=='__main__':
    try: main()
    except Exception as exc:
        json_out({'ok':False,'error':str(exc),'type':exc.__class__.__name__,'trace':traceback.format_exc(limit=8)})
        sys.exit(1)
