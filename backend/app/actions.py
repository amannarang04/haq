from .engine import evaluate_scheme

def unlock_suggestions(schemes: list[dict], profile: dict) -> list[dict]:
    suggestions = []
    for scheme in schemes:
        baseline = evaluate_scheme(scheme, profile)
        if baseline['status'] == 'eligible':
            continue
        cond_outcomes = {c['condition_id']: c['outcome'] for c in baseline.get('conditions', [])}
        for condition in scheme.get('conditions', []):
            hint = condition.get('unlock_hint')
            if not hint:
                continue
            # Only suggest unlocks for conditions that actually FAILED (not unanswered questions mid-interview!)
            if cond_outcomes.get(condition['id']) != 'fail':
                continue
            hypothetical = dict(profile)
            hypothetical[condition['fact']] = condition.get('unlock_value', condition.get('value'))
            result = evaluate_scheme(scheme, hypothetical)
            if result['status'] == 'eligible':
                suggestions.append({'hint': hint, 'scheme_id': scheme['scheme_id'], 'unlocks_count': 1, 'message': f'{hint} may unlock {scheme.get("name", {}).get("en", scheme["scheme_id"])}.'})
    grouped = {}
    for suggestion in suggestions:
        grouped.setdefault(suggestion['hint'], {'hint':suggestion['hint'], 'unlocks_count':0, 'schemes':[]})
        grouped[suggestion['hint']]['unlocks_count'] += 1
        grouped[suggestion['hint']]['schemes'].append(suggestion['scheme_id'])
    return sorted(grouped.values(), key=lambda item: (-item['unlocks_count'], item['hint']))

def build_roadmap(schemes: list[dict]) -> list[dict]:
    steps = {}
    for scheme in schemes:
        for step in scheme.get('roadmap_steps', []):
            current = steps.setdefault(step['id'], {'id':step['id'], 'title':step['title'], 'title_hi':step.get('title_hi', step['title']), 'documents':set(), 'depends_on':set(), 'schemes':[]})
            if not current.get('title_hi') and step.get('title_hi'):
                current['title_hi'] = step['title_hi']
            current['documents'].update(step.get('documents', []))
            current['depends_on'].update(step.get('depends_on', []))
            if scheme['scheme_id'] not in current['schemes']:
                current['schemes'].append(scheme['scheme_id'])
    ordered = []
    remaining = set(steps)
    while remaining:
        ready = sorted(step_id for step_id in remaining if not (steps[step_id]['depends_on'] & remaining))
        if not ready: ready = sorted(remaining)
        for step_id in ready:
            step = steps[step_id]
            ordered.append({**step, 'documents':sorted(step['documents']), 'depends_on':sorted(step['depends_on'])})
            remaining.remove(step_id)
    return ordered
