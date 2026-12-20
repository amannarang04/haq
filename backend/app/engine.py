from dataclasses import dataclass
from typing import Any, Literal
from datetime import date
from .governance import freshness

Outcome = Literal['pass', 'fail', 'unknown']
Status = Literal['eligible', 'not_eligible', 'near_miss', 'insufficient_information']

@dataclass
class ConditionResult:
    condition_id: str
    outcome: Outcome
    fact_value: Any
    required: Any
    gap: int | float | None = None
    explanation_key: str = ''

def compare(value: Any, op: str, target: Any) -> Outcome:
    if value is None:
        return 'unknown'
    try:
        if op == 'eq': return 'pass' if value == target else 'fail'
        if op == 'ne': return 'pass' if value != target else 'fail'
        if op == 'in': return 'pass' if value in target else 'fail'
        if op == 'not_in': return 'pass' if value not in target else 'fail'
        if op == 'lt': return 'pass' if value < target else 'fail'
        if op == 'lte': return 'pass' if value <= target else 'fail'
        if op == 'gt': return 'pass' if value > target else 'fail'
        if op == 'gte': return 'pass' if value >= target else 'fail'
        if op == 'between': return 'pass' if target[0] <= value <= target[1] else 'fail'
        if op == 'is_true': return 'pass' if value is True else 'fail'
        if op == 'is_false': return 'pass' if value is False else 'fail'
    except (TypeError, ValueError):
        return 'unknown'
    raise ValueError(f'Unsupported operator: {op}')

def numeric_gap(value: Any, op: str, target: Any) -> int | float | None:
    if not isinstance(value, (int, float)):
        return None
    if op == 'between' and isinstance(target, list):
        if value < target[0]: return target[0] - value
        if value > target[1]: return value - target[1]
        return 0
    if not isinstance(target, (int, float)):
        return None
    if op in ('lte', 'lt'): return max(0, value - target)
    if op in ('gte', 'gt'): return max(0, target - value)
    return None

def evaluate_scheme(scheme: dict, profile: dict, today: date | None = None) -> dict:
    results: list[ConditionResult] = []
    for condition in scheme.get('conditions', []):
        value = profile.get(condition['fact'])
        outcome = compare(value, condition['op'], condition['value'])
        results.append(ConditionResult(condition['id'], outcome, value, condition['value'], numeric_gap(value, condition['op'], condition['value']), condition.get('explain_key', condition['id'])))
    mandatory = [r for r, c in zip(results, scheme.get('conditions', [])) if c.get('mandatory', True)]
    failed = [r for r in mandatory if r.outcome == 'fail']
    unknown = [r for r in mandatory if r.outcome == 'unknown']
    near = None
    near_unit = None
    if len(failed) == 1:
        failed_condition = next(c for c in scheme['conditions'] if c['id'] == failed[0].condition_id)
        margin = failed_condition.get('near_miss_margin')
        if margin is not None and failed[0].gap is not None and failed[0].gap <= margin:
            near = failed[0]
            near_unit = 'years' if failed_condition['fact'] == 'age' else ('INR' if 'income' in failed_condition['fact'] else None)
    status: Status = 'near_miss' if near else ('not_eligible' if failed else ('insufficient_information' if unknown else 'eligible'))
    freshness_state = freshness(scheme, today)
    if status == 'eligible' and freshness_state['stale']:
        status = 'insufficient_information'
    provided_documents = set(profile.get('documents_have', []))
    document_status = [{'id': document, 'status': 'have' if document in provided_documents else 'missing'} for document in scheme.get('documents', [])]
    return {'scheme_id': scheme['scheme_id'], 'name': scheme.get('name', {}), 'status': status, 'matched_conditions': [r.condition_id for r in mandatory if r.outcome == 'pass'], 'failed_conditions': [r.condition_id for r in failed], 'unknown_conditions': [r.condition_id for r in unknown], 'conditions': [r.__dict__ for r in results], 'near_miss': ({'condition': near.condition_id, 'gap': near.gap, 'unit': near_unit} if near else None), 'source_url': scheme.get('source_url'), 'last_verified': scheme.get('last_verified'), 'review_by': scheme.get('review_by'), 'verified': scheme.get('verified', True), 'freshness_warning': 'Rule needs review before a firm result.' if freshness_state['stale'] else None, 'documents': scheme.get('documents', []), 'document_status': document_status, 'outcome_type': scheme.get('outcome_type', 'benefit'), 'portal_url': scheme.get('portal_url'), 'apply_at': scheme.get('apply_at', [])}
