from .engine import evaluate_scheme

PRIORITY = ['age', 'is_income_tax_payer', 'has_bank_account', 'is_unorganised_worker', 'monthly_income', 'is_epf_esic_member', 'is_nps_member', 'is_student', 'category', 'annual_family_income', 'state']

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

def why_for_fact(schemes: list[dict], fact: str, lang: str = 'en') -> str:
    names = []
    for scheme in schemes:
        if any(c.get('fact') == fact for c in scheme.get('conditions', [])):
            name = scheme.get('name', {})
            names.append(name.get(lang) or name.get('en') or scheme['scheme_id'])
    if not names:
        return 'I ask this because it is a condition in the scheme rules.' if lang != 'hi' else 'मैं यह सवाल योजना के नियम की वजह से पूछ रहा हूँ।'
    joined = ', '.join(names)
    if lang == 'hi':
        return f'मैं यह इसलिए पूछ रहा हूँ क्योंकि {joined} के नियम में यह ज़रूरी शर्त है।'
    return f'I ask this because it is a required rule condition for {joined}.'

def question_sequence(schemes: list[dict], profile: dict, max_questions: int = 8) -> list[str]:
    asked: list[str] = []
    for _ in range(max_questions):
        fact = next_fact(schemes, profile, asked, [])
        if not fact: break
        asked.append(fact)
    return asked
