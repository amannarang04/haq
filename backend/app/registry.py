import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def load_fact_registry() -> dict:
    return json.loads((ROOT / 'facts.json').read_text(encoding='utf-8'))

def validate_rule(rule: dict, registry: dict | None = None) -> list[str]:
    registry = registry or load_fact_registry()
    errors: list[str] = []
    if not rule.get('scheme_id'):
        errors.append('scheme_id is required')
    if not rule.get('source_url'):
        errors.append('source_url is required')
    if rule.get('verified', True):
        for field in ('last_verified', 'reviewer', 'review_by'):
            if not rule.get(field):
                errors.append(f'{field} is required for verified rules')
    known = set(registry.get('facts', {}))
    for condition in rule.get('conditions', []):
        fact = condition.get('fact')
        if fact not in known:
            errors.append(f'unknown fact: {fact}')
    return errors

def validate_rules(rules: list[dict], registry: dict | None = None) -> dict[str, list[str]]:
    return {rule.get('scheme_id', '<missing>'): validate_rule(rule, registry) for rule in rules}
