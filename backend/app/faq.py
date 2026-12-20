import re
from typing import Any

# Hand-written grounded FAQ entries per scheme.
# Hindi answers use proper Devanagari so hi-IN voice synthesis speaks naturally.
FAQ_ENTRIES: list[dict[str, Any]] = [
    {
        'id': 'eshram_cost',
        'scheme_id': 'eshram',
        'keywords': ['free', 'fee', 'cost', 'charge', 'paise', 'paisa', 'rupee', 'muft', 'shulk', 'kitna paisa', 'मुफ़्त', 'मुफ्त', 'फीस', 'पैसा', 'शुल्क'],
        'answer': {
            'en': 'e-Shram registration is completely free on the official portal. At a Common Service Centre (CSC), ask for the official receipt if any service fee is mentioned.',
            'hi': 'ई-श्रम पंजीकरण आधिकारिक पोर्टल पर बिल्कुल मुफ़्त है। अगर किसी जन सेवा केंद्र (CSC) पर कोई शुल्क लिया जाए, तो रसीद ज़रूर माँगें।',
        },
        'source_url': 'https://www.eshram.gov.in/faqs',
    },
    {
        'id': 'eshram_documents',
        'scheme_id': 'eshram',
        'keywords': ['document', 'documents', 'kagaz', 'kagzat', 'aadhaar', 'aadhar', 'passbook', 'mobile', 'carry', 'le jana', 'chahiye', 'कागज़', 'कागज', 'दस्तावेज़', 'आधार', 'पासबुक'],
        'answer': {
            'en': 'For e-Shram registration, carry your Aadhaar number, an Aadhaar-linked active mobile number, and your savings bank account details with IFSC.',
            'hi': 'ई-श्रम पंजीकरण के लिए अपना आधार नंबर, आधार से जुड़ा चालू मोबाइल नंबर और IFSC सहित बैंक खाता विवरण साथ रखें।',
        },
        'source_url': 'https://www.eshram.gov.in/faqs',
    },
    {
        'id': 'eshram_income',
        'scheme_id': 'eshram',
        'keywords': ['income', 'kamai', 'salary', 'aay', 'limit', 'seema', 'आय', 'कमाई', 'सीमा'],
        'answer': {
            'en': 'According to the official e-Shram FAQ, there is no income criterion for registering as an unorganised worker on e-Shram (you must not be an income tax payer or EPFO/ESIC member).',
            'hi': 'आधिकारिक ई-श्रम FAQ के अनुसार, पंजीकरण के लिए कोई आय सीमा नहीं है, लेकिन आप आयकर दाता या EPFO/ESIC सदस्य नहीं होने चाहिए।',
        },
        'source_url': 'https://www.eshram.gov.in/faqs',
    },
    {
        'id': 'pmsym_pension',
        'scheme_id': 'pm-sym',
        'keywords': ['pension', '3000', 'three thousand', 'teen hazaar', '60', 'saath', 'benefit', 'fayda', 'milta', 'milega', 'pmsym', 'maandhan', 'पेंशन', 'मानधन', 'फायदा', 'मिलता'],
        'answer': {
            'en': 'Under PM-SYM, enrolled unorganised workers receive a minimum assured pension of ₹3,000 per month after reaching age 60, subject to regular monthly contributions based on entry age.',
            'hi': 'PM-SYM में जुड़े असंगठित कामगारों को 60 साल की उम्र के बाद हर महीने कम से कम ₹3,000 की पेंशन मिलती है, बशर्ते मासिक योगदान जारी रहे।',
        },
        'source_url': 'https://www.labour.gov.in/offerings/schemes-and-services/details/pm-sym-QTOzATMtQWa',
    },
    {
        'id': 'apy_pension',
        'scheme_id': 'apy',
        'keywords': ['apy', 'atal', 'अटल', '1000', '5000', 'post office', 'auto debit', 'डाकघर'],
        'answer': {
            'en': 'Atal Pension Yojana (APY) is open to Indian citizens aged 18–40 with a savings bank or post office account who are not income tax payers (since October 1, 2022).',
            'hi': 'अटल पेंशन योजना (APY) 18 से 40 वर्ष के उन नागरिकों के लिए है जिनका बचत बैंक या डाकघर खाता है और जो आयकर दाता नहीं हैं (1 अक्टूबर 2022 से लागू नियम)।',
        },
        'source_url': 'https://www.jansuraksha.gov.in/',
    },
    {
        'id': 'pmsby_cover',
        'scheme_id': 'pmsby',
        'keywords': ['pmsby', 'suraksha', 'bima', 'insurance', 'accident', '20', '2 lakh', 'बीमा', 'दुर्घटना', 'सुरक्षा'],
        'answer': {
            'en': 'Pradhan Mantri Suraksha Bima Yojana (PMSBY) gives ₹2 lakh accidental death/total disability cover (₹1 lakh partial disability) for just ₹20 per year for account holders aged 18–70.',
            'hi': 'प्रधानमंत्री सुरक्षा बीमा योजना (PMSBY) में 18 से 70 वर्ष के बैंक खाताधारकों को केवल ₹20 प्रति वर्ष में ₹2 लाख का दुर्घटना बीमा कवर (आंशिक विकलांगता पर ₹1 लाख) मिलता है।',
        },
        'source_url': 'https://www.jansuraksha.gov.in/',
    },
    {
        'id': 'pmsym_apply',
        'scheme_id': 'pm-sym',
        'keywords': ['apply', 'where', 'kahan', 'enrol', 'enroll', 'join', 'csc', 'centre', 'center', 'register', 'कहाँ', 'आवेदन', 'कैसे', 'पंजीकरण'],
        'answer': {
            'en': 'You can enrol for PM-SYM through your nearest Common Service Centre (CSC) with Aadhaar, a savings bank passbook, and your mobile phone.',
            'hi': 'आप अपने नज़दीकी जन सेवा केंद्र (CSC) पर आधार, बचत बैंक पासबुक और मोबाइल फ़ोन लेकर PM-SYM में नामांकन करा सकते हैं।',
        },
        'source_url': 'https://www.labour.gov.in/offerings/schemes-and-services/details/pm-sym-QTOzATMtQWa',
    },
    {
        'id': 'scholarship_portal',
        'scheme_id': 'scholarship',
        'keywords': ['scholarship', 'chhatravritti', 'nsp', 'college', 'student', 'padhai', 'post matric', 'yasasvi', 'sister', 'behen', 'छात्रवृत्ति', 'कॉलेज', 'बहन', 'छात्र'],
        'answer': {
            'en': 'Applications and institute/state verification for post-matric scholarships are handled through the National Scholarship Portal (NSP) and state procedures. Confirm Karnataka-specific deadlines with your college scholarship desk.',
            'hi': 'पोस्ट-मैट्रिक छात्रवृत्ति का आवेदन और सत्यापन राष्ट्रीय छात्रवृत्ति पोर्टल (NSP) और राज्य प्रक्रिया से होता है। कर्नाटक की अंतिम तारीख़ अपने कॉलेज छात्रवृत्ति डेस्क से ज़रूर पूछें।',
        },
        'source_url': 'https://scholarships.gov.in/faq',
    },
    {
        'id': 'privacy_safety',
        'scheme_id': 'general',
        'keywords': ['privacy', 'safe', 'surakshit', 'data', 'aadhaar store', 'save', 'offline', 'local', 'phone number', 'गोपनीयता', 'सुरक्षित', 'डेटा', 'ऑफ़लाइन'],
        'answer': {
            'en': 'Haq does not ask for or store Aadhaar numbers, names, or phone numbers. Your session stays in memory on this device and can be wiped anytime with Reset.',
            'hi': 'हक़ न आधार नंबर माँगता है, न नाम या फ़ोन नंबर सहेजता है। आपका सत्र केवल इसी डिवाइस की मेमोरी में रहता है और रीसेट से तुरंत मिट जाता है।',
        },
        'source_url': None,
    },
    {
        'id': 'csc_help',
        'scheme_id': 'general',
        'keywords': ['csc', 'helpline', 'help', 'madad', 'contact', 'office', 'official', 'decision', 'मदद', 'सहायता', 'हेल्पलाइन', 'फ़ैसला'],
        'answer': {
            'en': 'Haq gives verified rule-based guidance, not an official government decision. For complex cases, missing certificates, or final submission, visit your nearest Common Service Centre (CSC).',
            'hi': 'हक़ नियमों पर आधारित मार्गदर्शन देता है, सरकारी अंतिम फ़ैसला नहीं। जटिल मामलों, नए प्रमाण पत्र या अंतिम आवेदन के लिए नज़दीकी जन सेवा केंद्र (CSC) पर जाएँ।',
        },
        'source_url': 'https://www.eshram.gov.in/faqs',
    },
]

REFUSAL = {
    'en': 'I do not have a verified answer for that question. Please ask at your nearest Common Service Centre (CSC) or check the official portal so you get accurate guidance.',
    'hi': 'इस सवाल का मेरे पास सत्यापित जवाब नहीं है। सही जानकारी के लिए कृपया अपने नज़दीकी जन सेवा केंद्र (CSC) या आधिकारिक पोर्टल पर पूछें।',
}

def _tokenize(text: str) -> set[str]:
    return set(re.findall(r'[\w\u0900-\u097f]+', text.lower()))

def answer_faq(question: str, lang: str = 'en', min_score: int = 2) -> dict[str, Any]:
    lang = 'hi' if lang == 'hi' else 'en'
    lower = question.lower().strip()
    normalized = (
        lower.replace('e-shram', 'eshram')
        .replace('e shram', 'eshram')
        .replace('pm-sym', 'pmsym')
        .replace('pm sym', 'pmsym')
        .replace('ई-श्रम', 'eshram')
        .replace('ई श्रम', 'eshram')
    )
    tokens = _tokenize(normalized)
    best_entry = None
    best_score = 0
    for entry in FAQ_ENTRIES:
        score = 0
        for kw in entry['keywords']:
            if ' ' in kw:
                if kw in normalized:
                    score += 2
            elif kw in tokens:
                score += 1
        scheme_alias = entry['scheme_id'].replace('-', '')
        if entry['scheme_id'] != 'general' and (entry['scheme_id'] in normalized or scheme_alias in tokens):
            score += 2
        if score > best_score:
            best_score = score
            best_entry = entry
    if best_entry and best_score >= min_score:
        return {
            'answered': True,
            'confidence': min(1.0, round(best_score / 4, 2)),
            'faq_id': best_entry['id'],
            'scheme_id': best_entry['scheme_id'],
            'answer': best_entry['answer'][lang],
            'source_url': best_entry['source_url'],
            'fallback_to_csc': False,
        }
    return {
        'answered': False,
        'confidence': 0.0,
        'faq_id': None,
        'scheme_id': None,
        'answer': REFUSAL[lang],
        'source_url': None,
        'fallback_to_csc': True,
    }
