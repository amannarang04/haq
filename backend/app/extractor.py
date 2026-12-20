from .parsers import parse_category, parse_period, parse_spoken_number, parse_yes_no

def extract_facts(text: str, asked_fact: str | None = None) -> dict:
    facts: dict = {}
    number = parse_spoken_number(text)
    category = parse_category(text)
    if category: facts['category'] = category
    lower = text.lower()
    if number and (asked_fact in ('age','monthly_income','annual_family_income') or any(token in lower for token in ('saal','year','income','kamai','monthly','month','mahine','hazaar','lakh','rupees','₹'))):
        if asked_fact == 'age' or 'saal' in lower or 'year' in lower:
            facts['age'] = number['value']
        elif asked_fact == 'annual_family_income' or number['period'] == 'yearly':
            facts['annual_family_income'] = number['value']
        else:
            facts['monthly_income'] = number['value']
        facts['_period'] = number['period']
    if any(token in lower for token in ('construction', 'gig worker', 'unorganised', 'unorganized')):
        facts['is_unorganised_worker'] = True
    if any(token in lower for token in ('student', 'college', 'university', 'padhai')):
        facts['is_student'] = True
    yes_no = parse_yes_no(text)
    if asked_fact in ('is_epf_esic_member','is_nps_member','is_income_tax_payer') and yes_no is not None:
        facts[asked_fact] = yes_no
    return facts
