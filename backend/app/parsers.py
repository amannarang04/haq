import re

ONES = {
    'zero':0,'shunya':0,'ek':1,'one':1,'do':2,'dui':2,'two':2,'teen':3,'tin':3,'three':3,'char':4,'chaar':4,'four':4,'paanch':5,'panch':5,'five':5,'chhe':6,'che':6,'six':6,'saat':7,'seven':7,'aath':8,'ath':8,'eight':8,'nau':9,'nine':9,
    'das':10,'ten':10,'gyarah':11,'barah':12,'terah':13,'chaudah':14,'pandrah':15,'solah':16,'satrah':17,'atharah':18,'unnis':19,'bees':20,'ikkis':21,'bais':22,'teis':23,'chaubees':24,'chobis':24,'pachees':25,'pachis':25,'chabbis':26,'sattais':27,'athais':28,'untees':29,'unatis':29,'tees':30,'bavan':52,'baavan':52,'chalis':40,'chaalis':40,'pachaas':50,'sath':60,'sattar':70,'assi':80,'nabbe':90
}
UNITS = {'sau':100,'hundred':100,'hazaar':1000,'hazar':1000,'thousand':1000,'lakh':100000,'lac':100000,'crore':10000000,'karod':10000000}
SPECIAL = {'dedh':1.5,'deḍh':1.5,'dhai':2.5,'saade':0.5,'ढाई':2.5}

def _period(text: str) -> str:
    lower = text.lower()
    if re.search(r'per\s*month|monthly|month|mahine|maheene|महीने|मासिक', lower): return 'monthly'
    if re.search(r'per\s*year|yearly|annual|saal|वर्ष|साल|वार्षिक', lower): return 'yearly'
    return 'unknown'

def _word_value(words: list[str]) -> float:
    total = 0.0
    current = 0.0
    for word in words:
        if word in SPECIAL:
            current += SPECIAL[word]
        elif word in ONES:
            current += ONES[word]
        elif word in UNITS:
            unit = UNITS[word]
            if unit >= 1000:
                total += (current or 1) * unit
                current = 0
            else:
                current = (current or 1) * unit
    return total + current

def parse_spoken_number(text: str) -> dict | None:
    period = _period(text)
    lower = text.lower().replace(',', '').replace('-', ' ')
    digit = re.search(r'(?<!\d)(\d+(?:\.\d+)?)\s*(k|thousand|hazaar|lakh|lac|crore|karod)?', lower)
    if digit:
        value = float(digit.group(1))
        multiplier = {'k':1000,'thousand':1000,'hazaar':1000,'lakh':100000,'lac':100000,'crore':10000000,'karod':10000000}.get(digit.group(2), 1)
        value *= multiplier
        return {'value': int(value) if value.is_integer() else value, 'period': period}
    tokens = re.findall(r'[a-zA-Zḍ]+|ढाई', lower)
    tokens = [token for token in tokens if token in ONES or token in UNITS or token in SPECIAL]
    if not tokens:
        return None
    value = _word_value(tokens)
    return {'value': int(value) if float(value).is_integer() else value, 'period': period}

def parse_category(text: str) -> str | None:
    lower = text.lower()
    for category in ('sc','st','obc','general'):
        if re.search(rf'\b{category}\b', lower): return category.upper()
    if 'अनुसूचित जाति' in text: return 'SC'
    if 'अनुसूचित जनजाति' in text: return 'ST'
    return None

def parse_yes_no(text: str) -> bool | None:
    lower = text.lower().strip()
    if re.search(r'\b(haan|ha|yes|y|ji haan|bilkul|correct|sahi)\b', lower): return True
    if re.search(r'\b(nahi|nahin|no|n|galat|wrong)\b', lower): return False
    return None

def parse_period(text: str) -> str:
    return _period(text)
