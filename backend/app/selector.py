from .engine import evaluate_scheme

PRIORITY = ['state', 'age', 'occupation', 'monthly_income', 'annual_family_income', 'category', 'is_student']

def next_fact(schemes: list[dict], profile: dict, asked: list[str] | set[str] | None = None, declined: list[str] | set[str] | None = None) -> str | None:
    asked = set(asked or [])
    declined = set(declined or [])
    scores: dict[str, int] = {}
    for scheme in schemes:
        result = evaluate_scheme(scheme, profile)
        if result['status'] != 'insufficient_information':
            continue
        for condition in scheme.get('conditions', []):
            if condition['id'] in result['unknown_conditions']:
                fact = condition['fact']
                if fact not in asked and fact not in declined:
                    scores[fact] = scores.get(fact, 0) + 1
    if not scores: return None
    return sorted(scores, key=lambda fact: (-scores[fact], PRIORITY.index(fact) if fact in PRIORITY else len(PRIORITY)))[0]

def question_sequence(schemes: list[dict], profile: dict, max_questions: int = 8) -> list[str]:
    asked: list[str] = []
    for _ in range(max_questions):
        fact = next_fact(schemes, profile, asked, [])
        if not fact: break
        asked.append(fact)
    return asked
