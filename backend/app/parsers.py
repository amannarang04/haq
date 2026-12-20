import re

DEVANAGARI_DIGITS = str.maketrans('०१२३४५६७८९', '0123456789')

ONES = {
    'zero':0,'shunya':0,'शून्य':0,'ek':1,'one':1,'एक':1,'do':2,'dui':2,'two':2,'दो':2,'teen':3,'tin':3,'three':3,'तीन':3,'char':4,'chaar':4,'four':4,'चार':4,'paanch':5,'panch':5,'five':5,'पांच':5,'पाँच':5,'chhe':6,'che':6,'chhah':6,'six':6,'छह':6,'छः':6,'saat':7,'seven':7,'सात':7,'aath':8,'ath':8,'eight':8,'आठ':8,'nau':9,'nine':9,'नौ':9,
    'das':10,'ten':10,'दस':10,'gyarah':11,'ग्यारह':11,'barah':12,'बारह':12,'terah':13,'तेरह':13,'chaudah':14,'चौदह':14,'pandrah':15,'पंद्रह':15,'solah':16,'सोलह':16,'satrah':17,'सत्रह':17,'atharah':18,'अठारह':18,'unnis':19,'उन्नीस':19,'bees':20,'bis':20,'बीस':20,'ikkis':21,'bais':22,'teis':23,'chaubees':24,'chobis':24,'चौबीस':24,'pachees':25,'pachis':25,'पच्चीस':25,'chabbis':26,'sattais':27,'athais':28,'untees':29,'unatis':29,'tees':30,'तीस':30,'iktees':31,'battees':32,'taintees':33,'chauntees':34,'paintees':35,'पैंतीस':35,'chhattis':36,'saintees':37,'adtees':38,'untalis':39,'chalis':40,'chaalis':40,'चालीस':40,'iktalis':41,'bayalis':42,'pachaas':50,'pachas':50,'पचास':50,'bavan':52,'baavan':52,'बावन':52,'sath':60,'saath':60,'साठ':60,'sattar':70,'सत्तर':70,'assi':80,'अस्सी':80,'nabbe':90,'नब्बे':90
}
UNITS = {'sau':100,'hundred':100,'सौ':100,'hazaar':1000,'hazar':1000,'thousand':1000,'हज़ार':1000,'हजार':1000,'lakh':100000,'lac':100000,'लाख':100000,'crore':10000000,'karod':10000000,'करोड़':10000000}
SPECIAL = {'dedh':1.5,'deḍh':1.5,'डेढ़':1.5,'dhai':2.5,'dhaai':2.5,'ढाई':2.5,'saade':0.5,'sade':0.5,'साढ़े':0.5}

def _normalize_digits(text: str) -> str:
    return text.translate(DEVANAGARI_DIGITS)

def _period(text: str) -> str:
    lower = text.lower()
    if re.search(r'per\s*month|monthly|month|mahine|maheene|mahina|महीने|महीना|मासिक|माह', lower): return 'monthly'
    if re.search(r'per\s*year|yearly|annual|saalana|salana|saal|सालाना|वर्ष|साल|वार्षिक', lower): return 'yearly'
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
    text = _normalize_digits(text)
    period = _period(text)
    lower = text.lower().replace(',', '').replace('-', ' ')
    digit = re.search(r'(?<!\d)(\d+(?:\.\d+)?)\s*(k|thousand|hazaar|hazar|हज़ार|हजार|lakh|lac|लाख|crore|karod|करोड़)?', lower)
    if digit:
        value = float(digit.group(1))
        multiplier = {
            'k':1000,'thousand':1000,'hazaar':1000,'hazar':1000,'हज़ार':1000,'हजार':1000,
            'lakh':100000,'lac':100000,'लाख':100000,
            'crore':10000000,'karod':10000000,'करोड़':10000000,
        }.get(digit.group(2), 1)
        value *= multiplier
        return {'value': int(value) if value.is_integer() else value, 'period': period}
    tokens = re.findall(r'[a-zA-Zḍ]+|[\u0900-\u097f]+', lower)
    tokens = [token for token in tokens if token in ONES or token in UNITS or token in SPECIAL]
    if not tokens:
        return None
    value = _word_value(tokens)
    return {'value': int(value) if float(value).is_integer() else value, 'period': period}

def parse_category(text: str) -> str | None:
    lower = text.lower()
    for category in ('sc','st','obc','ebc','dnt','general'):
        if re.search(rf'\b{category}\b', lower): return category.upper()
    if 'अनुसूचित जाति' in text: return 'SC'
    if 'अनुसूचित जनजाति' in text: return 'ST'
    if 'अन्य पिछड़ा' in text or 'ओबीसी' in text or 'pichhda' in lower: return 'OBC'
    if 'सामान्य' in text or 'जनरल' in text: return 'GENERAL'
    return None

def parse_yes_no(text: str) -> bool | None:
    lower = text.lower().strip()
    if re.search(r'\b(nahi|nahin|na|no|nope|n|galat|wrong|never|bharte nahi|nahi hai|nahi karta|nahi karti)\b', lower) or any(w in text for w in ('नहीं', 'नही', 'ना', 'गलत')):
        return False
    if re.search(r'\b(haan|ha|yes|yep|yeah|y|ji haan|bilkul|correct|sahi)\b', lower) or any(w in text for w in ('हाँ', 'हां', 'जी हाँ', 'सही', 'बिल्कुल')):
        return True
    return None

def parse_period(text: str) -> str:
    return _period(text)
