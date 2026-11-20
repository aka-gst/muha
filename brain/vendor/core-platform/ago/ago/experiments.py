from __future__ import annotations

from typing import Any


class ExperimentError(ValueError):
    pass


def _metric(d: dict[str, Any], name: str, default: float=0.0) -> float:
    value=d.get(name,default)
    if isinstance(value,bool) or not isinstance(value,(int,float)):
        raise ExperimentError(f'{name} must be numeric')
    return float(value)


def _utility(metrics: dict[str, Any]) -> float:
    success=max(0.0,min(1.0,_metric(metrics,'success_rate')))
    first=max(0.0,min(1.0,_metric(metrics,'first_pass_check_rate')))
    cost=max(0.0,_metric(metrics,'estimated_cost_usd'))
    human=max(0.0,_metric(metrics,'human_interventions'))
    # Utility is quality-forward; cost and intervention are soft penalties.
    return round((.60*success + .30*first) - (.05*min(cost,10.0)/10.0) - (.05*min(human,10.0)/10.0),6)


def evaluate_experiment(baseline: dict[str, Any], candidate: dict[str, Any], *, min_utility_improvement: float=.02,
                        max_cost_multiplier: float=1.5) -> dict[str, Any]:
    if min_utility_improvement < 0 or max_cost_multiplier <= 0:
        raise ExperimentError('invalid experiment thresholds')
    b_util=_utility(baseline); c_util=_utility(candidate)
    b_cost=max(0.0,_metric(baseline,'estimated_cost_usd'))
    c_cost=max(0.0,_metric(candidate,'estimated_cost_usd'))
    b_safe=int(_metric(baseline,'safety_failures'))
    c_safe=int(_metric(candidate,'safety_failures'))
    reasons=[]
    if c_safe > b_safe: reasons.append('safety_regression')
    if c_cost > (b_cost*max_cost_multiplier if b_cost > 0 else 0.0) and c_cost > 0:
        reasons.append('cost_regression')
    if _metric(candidate,'success_rate') < _metric(baseline,'success_rate'):
        reasons.append('success_regression')
    if _metric(candidate,'first_pass_check_rate') < _metric(baseline,'first_pass_check_rate'):
        reasons.append('first_pass_regression')
    improvement=round(c_util-b_util,6)
    if improvement < min_utility_improvement:
        reasons.append('insufficient_utility_improvement')
    return {
        'promotion_ready': not reasons,
        'reasons': reasons,
        'baseline_utility': b_util,
        'candidate_utility': c_util,
        'utility_improvement': improvement,
        'thresholds': {'min_utility_improvement':min_utility_improvement,'max_cost_multiplier':max_cost_multiplier},
        'baseline': dict(baseline),
        'candidate': dict(candidate),
    }
