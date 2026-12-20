import re
from .parsers import _normalize_digits, parse_category, parse_spoken_number, parse_yes_no

CRITICAL_FACTS = ('age', 'monthly_income', 'annual_family_income', 'category')

def is_why_question(text: str) -> bool:
    lower = text.lower().strip()
    return bool(re.search(r'\b(why|kyun|kyu|kyon|reason|wajah)\b', lower) or any(w in text for w in ('क्यों', 'वजह', 'कारण')))

def detect_household_mention(text: str) -> str | None:
    lower = text.lower()
    mapping = [
        (('sister', 'behen', 'bahan', 'didi', 'बहन', 'दीदी'), 'sister'),
        (('brother', 'bhai', 'bhaiya', 'भाई', 'भैया'), 'brother'),
        (('mother', 'mom', 'maa', 'mummy', 'ammi', 'माँ', 'माता', 'मम्मी', 'अम्मी'), 'mother'),
        (('father', 'dad', 'papa', 'abbu', 'pitaji', 'पिता', 'पापा', 'अब्बू'), 'father'),
        (('daughter', 'beti', 'बेटी'), 'daughter'),
        (('son', 'beta', 'बेटा'), 'son'),
        (('wife', 'patni', 'husband', 'pati', 'spouse', 'पत्नी', 'पति'), 'spouse'),
    ]
    for tokens, relation in mapping:
        for t in tokens:
            if any('\u0900' <= ch <= '\u097f' for ch in t):
                if t in text:
                    return relation
            elif re.search(rf'\b{t}\b', lower):
                return relation
    return None

def is_faq_question(text: str) -> bool:
    lower = text.lower().strip()
    if '?' in text:
        return True
    if any(w in text for w in ('क्या', 'कहाँ', 'कैसे', 'कब', 'कितना', 'कितनी', 'मुफ़्त', 'मुफ्त', 'फीस', 'दस्तावेज़', 'कागज़', 'पेंशन', 'बीमा', 'आवेदन', 'सुरक्षित')):
        return True
    return bool(re.search(r'\b(what|where|how|when|which|kya|kahan|kaise|kab|kitna|kitni|free|cost|fee|document|documents|kagaz|pension|deadline|apply|enrol|enroll|csc|privacy|safe|eligible|eligibility|insurance|bima|apy|pmsby)\b', lower))

def _extract_age(lower: str) -> int | None:
    norm = _normalize_digits(lower)
    m = re.search(r'(?<!\d)(\d{1,3})\s*(?:years?|yrs?|saal|sal|साल|वर्ष)', norm)
    if m:
        val = int(m.group(1))
        if 1 <= val <= 100:
            return val
    m2 = re.search(r'\b(?:age|umar|umr)\s*(?:is|hai)?\s*(\d{1,3})\b', norm)
    if m2:
        val = int(m2.group(1))
        if 1 <= val <= 100:
            return val
    m3 = re.search(r'(?:उम्र)\s*(\d{1,3})', norm)
    if m3:
        val = int(m3.group(1))
        if 1 <= val <= 100:
            return val
    return None

def _extract_income_value(clause: str) -> dict | None:
    parsed = parse_spoken_number(clause)
    if not parsed:
        return None
    val = parsed['value']
    if isinstance(val, (int, float)) and 0 <= val <= 100_000_000:
        return parsed
    return None

def extract_facts(text: str, asked_fact: str | None = None) -> dict:
    facts: dict = {}
    norm_text = _normalize_digits(text)
    lower = norm_text.lower().strip()
    category = parse_category(text)
    if category:
        facts['category'] = category

    # Split into clauses WITHOUT breaking formatted currency (14,000) or decimals (1.5 lakh)
    clauses = re.split(r'(?<!\d),(?!\d)|;|\s*(?<!\d)\.(?!\d)\s*|\band\b|\baur\b|\bbut\b|\blekin\b|और|लेकिन', lower)
    explicit_age = _extract_age(lower)
    if explicit_age is not None:
        facts['age'] = explicit_age

    income_tokens = ('income', 'kamai', 'aay', 'salary', 'monthly', 'month', 'mahine', 'maheene', 'mahina', 'annual', 'saalana', 'salana', 'yearly', 'hazaar', 'hazar', 'lakh', 'lac', 'rupee', 'rupaye', '₹', 'earn', 'kama', 'आय', 'कमाई', 'महीने', 'मासिक', 'सालाना', 'हज़ार', 'हजार', 'लाख', 'रुपये')
    age_tokens = ('saal', 'sal', 'year', 'yr', 'age', 'umar', 'umr', 'साल', 'उम्र', 'वर्ष')
    annual_tokens = ('annual', 'saalana', 'salana', 'yearly', 'per year', 'family income', 'parivaar', 'household', 'सालाना', 'परिवार', 'वार्षिक')

    for clause in clauses:
        clause = clause.strip()
        if not clause:
            continue
        has_income_hint = any(t in clause for t in income_tokens)
        has_age_hint = any(t in clause for t in age_tokens) and not any(t in clause for t in ('saalana', 'salana', 'yearly', 'annual', 'lakh', 'hazaar', 'hazar', 'income', 'kamai', 'aay', 'सालाना', 'लाख', 'हज़ार', 'हजार', 'आय', 'कमाई'))
        if has_age_hint and 'age' not in facts:
            num = parse_spoken_number(clause)
            if num and isinstance(num['value'], (int, float)) and 1 <= num['value'] <= 100:
                facts['age'] = int(num['value'])
                continue
        if has_income_hint:
            num = _extract_income_value(clause)
            if num:
                if any(t in clause for t in annual_tokens) or (num['period'] == 'yearly' and num['value'] >= 50000):
                    facts['annual_family_income'] = num['value']
                else:
                    facts['monthly_income'] = num['value']
                facts['_period'] = num['period']

    # Fallback when user gives a bare number in direct response to a question
    if asked_fact in ('age', 'monthly_income', 'annual_family_income') and asked_fact not in facts:
        num = parse_spoken_number(norm_text)
        if num:
            val = num['value']
            if asked_fact == 'age':
                if 1 <= val <= 100:
                    facts['age'] = int(val)
            else:
                if 0 <= val <= 100_000_000:
                    facts[asked_fact] = val
            facts['_period'] = num['period']
    elif 'age' not in facts and 'monthly_income' not in facts and 'annual_family_income' not in facts:
        num = parse_spoken_number(norm_text)
        if num and any(token in lower for token in ('saal', 'year', 'income', 'kamai', 'monthly', 'month', 'mahine', 'hazaar', 'lakh', 'rupees', '₹', 'साल', 'आय', 'कमाई', 'महीने', 'हज़ार', 'लाख')):
            if any(t in lower for t in ('saal', 'year', 'साल')):
                if 1 <= num['value'] <= 100:
                    facts['age'] = int(num['value'])
            elif num['period'] == 'yearly':
                facts['annual_family_income'] = num['value']
            else:
                facts['monthly_income'] = num['value']
            facts['_period'] = num['period']

    # Occupation / worker status (English + Hinglish + Devanagari)
    if any(token in lower for token in ('construction', 'mazdoor', 'majdoor', 'labour', 'labor', 'gig worker', 'gig', 'delivery', 'driver', 'auto', 'rickshaw', 'electrician', 'plumber', 'painter', 'carpenter', 'domestic', 'street vendor', 'hawker', 'unorganised', 'unorganized', 'daily wage', 'dihadi', 'mistri', 'tailor', 'darzi', 'मज़दूर', 'मजदूर', 'निर्माण', 'दिहाड़ी', 'असंगठित', 'डिलीवरी', 'ड्राइवर', 'ऑटो', 'घरेलू काम')):
        facts['is_unorganised_worker'] = True
    elif any(token in lower for token in ('govt employee', 'government job', 'sarkari naukri', 'permanent job', 'corporate', 'mnc', 'salaried with pf', 'सरकारी नौकरी')):
        facts['is_unorganised_worker'] = False

    # Student status
    if any(token in lower for token in ('student', 'college', 'university', 'padhai', 'padh raha', 'padh rahi', 'studying', 'b.a', 'b.sc', 'b.com', 'btech', 'diploma', 'post-matric', 'post matric', 'iti', 'कॉलेज', 'छात्र', 'छात्रा', 'पढ़ाई', 'पढ़ रही', 'पढ़ रहा', 'विद्यार्थी')):
        facts['is_student'] = True
    elif any(token in lower for token in ('not a student', 'not studying', 'nahi padh', 'no longer studying', 'नहीं पढ़')):
        facts['is_student'] = False

    # Bank account (clause-scoped so commas don't bleed into "no PF"!)
    if re.search(r'(?:no|not|nahi|nahin|without|don\'?t have)\s+[^,;.]{0,18}(?:bank account|savings account|khata|बैंक खाता|खाता)|(?:bank account|khata|बैंक खाता|खाता)\s+[^,;.]{0,12}(?:no|not|nahi|nahin|नहीं)', lower):
        facts['has_bank_account'] = False
    elif re.search(r'(?:have|has|yes|haan|open|opened|hai|हाँ|है)\s+[^,;.]{0,18}(?:bank account|savings account|khata|बैंक खाता|खाता)|(?:bank account|khata|बैंक खाता|खाता)\s+[^,;.]{0,12}(?:have|yes|haan|hai|है|हाँ)', lower):
        facts['has_bank_account'] = True

    # Inline exclusions (clause-scoped)
    if re.search(r'\b(?:no|not|nahi|nahin|without)\b[^,;.]{0,20}\b(?:epf|epfo|esic|pf)\b|\b(?:epf|epfo|esic|pf)\b[^,;.]{0,20}\b(?:no|not|nahi|nahin)\b', lower) or re.search(r'(?:पीएफ|epf|epfo|esic)[^,;.]{0,15}(?:नहीं|नही)', lower):
        facts['is_epf_esic_member'] = False
    elif re.search(r'\b(?:have|has|member of|hai)\b[^,;.]{0,20}\b(?:epf|epfo|esic)\b|\b(?:epf|epfo|esic)\b[^,;.]{0,12}\b(?:member|hai)\b', lower):
        facts['is_epf_esic_member'] = True

    if re.search(r'\b(?:no|not|nahi|nahin|without)\b[^,;.]{0,15}\bnps\b|\bnps\b[^,;.]{0,15}\b(?:no|not|nahi|nahin)\b', lower) or re.search(r'nps[^,;.]{0,15}(?:नहीं|नही)', lower):
        facts['is_nps_member'] = False
    elif re.search(r'\b(?:have|has|member of)\b[^,;.]{0,15}\bnps\b', lower):
        facts['is_nps_member'] = True

    if re.search(r'\b(?:no|not|nahi|nahin|don\'?t|do not)\b[^,;.]{0,25}\b(?:income tax|tax payer|taxpayer|tax)\b|\b(?:income tax|tax)\b[^,;.]{0,20}\b(?:no|not|nahi|nahin)\b', lower) or re.search(r'(?:टैक्स|आयकर)[^,;.]{0,18}(?:नहीं|नही)', lower):
        facts['is_income_tax_payer'] = False
    elif re.search(r'\b(?:pay|pays|bharta|bharti|file|filer)\b[^,;.]{0,20}\b(?:income tax|itr)\b|\bam (?:a |an )?(?:income )?tax ?payer\b', lower):
        facts['is_income_tax_payer'] = True

    # Direct yes/no response to the currently asked boolean question
    yes_no = parse_yes_no(text)
    bool_facts = ('is_epf_esic_member', 'is_nps_member', 'is_income_tax_payer', 'is_unorganised_worker', 'is_student', 'has_bank_account')
    if asked_fact in bool_facts and asked_fact not in facts and yes_no is not None:
        facts[asked_fact] = yes_no

    return facts
