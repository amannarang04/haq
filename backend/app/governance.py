from datetime import date
import json
from pathlib import Path
from .registry import validate_rule

def freshness(rule: dict, today: date | None = None) -> dict:
    today = today or date.today()
    review_by = rule.get('review_by')
    if not review_by:
        return {'stale': rule.get('verified', False) is True, 'review_by': review_by}
    try:
        stale = today > date.fromisoformat(review_by)
    except ValueError:
        stale = True
    return {'stale': stale, 'review_by': review_by}

def validate_for_studio(rule: dict) -> dict:
    errors = validate_rule(rule)
    return {'valid': not errors, 'errors': errors, 'rule': rule}

def append_review(root: Path, payload: dict) -> None:
    queue = root / 'review_queue.jsonl'
    with queue.open('a', encoding='utf-8') as handle:
        handle.write(json.dumps(payload, ensure_ascii=False) + '\n')
