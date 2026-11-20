from __future__ import annotations

from dataclasses import dataclass
import math
from typing import Any, Iterable


class OpportunityError(ValueError):
    pass


def _unit(raw: dict[str, Any], name: str) -> float:
    value=raw.get(name)
    if isinstance(value, bool) or not isinstance(value,(int,float)) or not math.isfinite(float(value)):
        raise OpportunityError(f'{name} must be a finite number in [0,1]')
    value=float(value)
    if value < 0 or value > 1:
        raise OpportunityError(f'{name} must be in [0,1]')
    return value


@dataclass(frozen=True)
class OpportunityCandidate:
    id: str
    title: str
    expected_value: float
    evidence_strength: float
    implementation_cost: float
    reversibility: float
    external_dependency_burden: float
    risk: float
    automation_potential: float
    reusability: float
    requires_external_action: bool = False
    summary: str = ''
    sources: tuple[str, ...] = ()

    @classmethod
    def from_dict(cls, raw: dict[str, Any]) -> 'OpportunityCandidate':
        if not isinstance(raw,dict): raise OpportunityError('candidate must be an object')
        cid=raw.get('id'); title=raw.get('title')
        if not isinstance(cid,str) or not cid.strip(): raise OpportunityError('id is required')
        if not isinstance(title,str) or not title.strip(): raise OpportunityError('title is required')
        sources=raw.get('sources',[])
        if not isinstance(sources,list) or not all(isinstance(x,str) and x for x in sources):
            raise OpportunityError('sources must be a list of non-empty strings')
        return cls(
            id=cid.strip(), title=title.strip(),
            expected_value=_unit(raw,'expected_value'),
            evidence_strength=_unit(raw,'evidence_strength'),
            implementation_cost=_unit(raw,'implementation_cost'),
            reversibility=_unit(raw,'reversibility'),
            external_dependency_burden=_unit(raw,'external_dependency_burden'),
            risk=_unit(raw,'risk'),
            automation_potential=_unit(raw,'automation_potential'),
            reusability=_unit(raw,'reusability'),
            requires_external_action=bool(raw.get('requires_external_action',False)),
            summary=str(raw.get('summary','')),
            sources=tuple(sources),
        )

    def to_dict(self) -> dict[str, Any]:
        return {
            'id':self.id,'title':self.title,'expected_value':self.expected_value,
            'evidence_strength':self.evidence_strength,'implementation_cost':self.implementation_cost,
            'reversibility':self.reversibility,'external_dependency_burden':self.external_dependency_burden,
            'risk':self.risk,'automation_potential':self.automation_potential,'reusability':self.reusability,
            'requires_external_action':self.requires_external_action,'summary':self.summary,'sources':list(self.sources),
        }


def opportunity_score(c: OpportunityCandidate) -> float:
    positive=(.28*c.expected_value + .22*c.evidence_strength + .10*c.reversibility + .16*c.automation_potential + .14*c.reusability)
    negative=(.05*c.implementation_cost + .12*c.risk + .05*c.external_dependency_burden)
    if c.requires_external_action:
        negative += .03
    return round(max(0.0,min(1.0,positive-negative)),6)


def rank_opportunities(candidates: Iterable[OpportunityCandidate]) -> list[dict[str, Any]]:
    rows=[]
    for c in candidates:
        d=c.to_dict(); d['score']=opportunity_score(c); rows.append(d)
    return sorted(rows,key=lambda x:(-x['score'],-x['evidence_strength'],x['id']))


def propose_experiment_graph(candidate: OpportunityCandidate, *, include_human_gate: bool=False) -> dict[str, Any]:
    if candidate.requires_external_action and not include_human_gate:
        return {'executable':False,'reason':'human_gate_required','graph':None}
    nodes=[
        {'id':'explore','kind':'model','input':{'prompt':f'Create a bounded offline experiment for: {candidate.title}'},
         'config':{'artifact_name':'candidate.md'},'transitions':{}},
        {'id':'verify','kind':'check','depends_on':['explore'],
         'input':{'type':'artifact_constraints','source':'run_artifacts','min_count':1},
         'transitions':{}},
    ]
    if candidate.requires_external_action:
        nodes[1]['transitions']={'success':{'target':'gate','requires':[{'type':'artifact_from','node':'explore'},{'type':'check_passed','node':'verify'}]},'failure':'END_FAILURE'}
        nodes.append({'id':'gate','kind':'human_gate','depends_on':['verify'],'transitions':{'success':'END_SUCCESS','rejected':'END_FAILURE'}})
        authority='external_action'
    else:
        nodes[1]['transitions']={'success':{'target':'END_SUCCESS','requires':[{'type':'artifact_from','node':'explore'},{'type':'check_passed','node':'verify'}]},'failure':'END_FAILURE'}
        authority='advisory'
    graph={'id':f'opportunity-{candidate.id}','policy':{'max_steps':12,'max_parallel':2,'max_model_calls':3,'max_estimated_cost_usd':2.0},'nodes':nodes,
           'task_contract':{'objective':f'Validate opportunity: {candidate.title}','authority':authority,'required_evidence':['candidate.md','verify'],'harness_mode':'full'}}
    return {'executable':True,'reason':None,'graph':graph}
