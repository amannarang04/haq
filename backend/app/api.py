import base64
import json
import os
import sys
from pathlib import Path
from urllib.parse import quote
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field
from .actions import build_roadmap, unlock_suggestions
from .engine import evaluate_scheme
from .extractor import (
    CRITICAL_FACTS,
    detect_household_mention,
    extract_facts,
    is_faq_question,
    is_why_question,
)
from .faq import answer_faq
from .governance import append_review, validate_for_studio
from .parsers import parse_yes_no
from .selector import next_fact, why_for_fact
from .session import Member, store
from .speech import speech_status, transcribe_bytes
from .tts import VOICES as TTS_VOICES, synthesize_mp3, tts_available

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

app = FastAPI(title='Haq local-first API', version='1.0.0')
_extra_origins = [o.strip() for o in os.getenv('ALLOWED_ORIGINS', '').split(',') if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=['http://127.0.0.1:5173', 'http://localhost:5173', 'http://127.0.0.1:4173', 'http://localhost:4173', *_extra_origins],
    allow_origin_regex=r'^https://.*\.vercel\.app$',
    allow_methods=['*'],
    allow_headers=['*'],
)

MAX_QUESTIONS = 8
SHARED_HOUSEHOLD_FACTS = {'annual_family_income'}

class EvaluationRequest(BaseModel):
    profile: dict = Field(default_factory=dict)

class TTSRequest(BaseModel):
    text: str
    language: str = 'en'
    rate: float = 0.92

class TextRequest(BaseModel):
    text: str
    member_id: str | None = None
    language: str = 'en'

class FactRequest(BaseModel):
    fact: str
    value: object
    member_id: str | None = None
    language: str = 'en'

class ConfirmRequest(BaseModel):
    fact: str
    confirmed: bool
    member_id: str | None = None
    language: str = 'en'

class MemberRequest(BaseModel):
    relation: str
    language: str = 'en'
    prefill: dict = Field(default_factory=dict)

class SelectMemberRequest(BaseModel):
    member_id: str
    language: str = 'en'

class WhatIfRequest(BaseModel):
    fact: str
    value: object
    member_id: str | None = None

class DocumentRequest(BaseModel):
    document_id: str
    have: bool = True
    member_id: str | None = None

class StudioRequest(BaseModel):
    rule: dict

class ReviewRequest(BaseModel):
    rule_id: str
    session_id: str | None = None
    note: str

class FAQRequest(BaseModel):
    question: str
    language: str = 'en'

def load_schemes() -> list[dict]:
    return [json.loads(path.read_text(encoding='utf-8')) for path in sorted((ROOT / 'rules').glob('*.json'))]

def load_templates(lang: str = 'en') -> dict:
    code = 'hi' if lang == 'hi' else 'en'
    return json.loads((ROOT / 'templates' / f'{code}.json').read_text(encoding='utf-8'))

def _session_or_404(session_id: str):
    try:
        return store.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail='session not found') from exc

def _active_member(session, member_id: str | None = None) -> Member:
    if member_id and member_id in session.members:
        session.active_member_id = member_id
    return session.members[session.active_member_id]

def _confirmation_text(fact: str, value, lang: str = 'en', relation: str = 'self') -> str:
    code = 'hi' if lang == 'hi' else 'en'
    formatted = f'{value:,}' if isinstance(value, int) and 'income' in fact else str(value)
    if relation and relation != 'self':
        confirm_map = THIRD_PERSON_QUESTIONS[code]['confirm']
        if fact in confirm_map:
            return confirm_map[fact].format(
                value=formatted,
                rel=relation,
                rel_poss=RELATION_POSS_HI.get(relation, f'आपके {relation}'),
            )
    tpl = load_templates(code)
    confirm_map = tpl.get('confirm', {})
    if fact in confirm_map:
        return confirm_map[fact].format(value=formatted)
    if code == 'hi':
        return f'आपने {fact} = {formatted} बताया। क्या यह सही है?'
    return f'You said {fact} is {formatted}. Is that correct?'

def _next_prompt(member: Member, schemes: list[dict], lang: str = 'en') -> dict:
    tpl = load_templates(lang)
    if len(member.asked) >= MAX_QUESTIONS:
        member.current_fact = None
        return {
            'next_fact': None,
            'next_question': tpl.get('complete'),
            'next_question_simple': tpl.get('complete'),
            'question_count': len(member.asked),
            'complete': True,
        }
    fact = next_fact(schemes, member.confirmed, asked=[], declined=member.declined)
    member.current_fact = fact
    if not fact:
        return {
            'next_fact': None,
            'next_question': tpl.get('complete'),
            'next_question_simple': tpl.get('complete'),
            'question_count': len(member.asked),
            'complete': True,
        }
    if fact not in member.asked:
        member.asked.append(fact)
    return {
        'next_fact': fact,
        'next_question': _question_for_member(fact, member.relation, lang, simple=False),
        'next_question_simple': _question_for_member(fact, member.relation, lang, simple=True),
        'question_count': len(member.asked),
        'complete': False,
    }

def _smart_roadmap(schemes: list[dict], profile: dict) -> list[dict]:
    # Prioritize steps for eligible & near-miss schemes; avoid showing irrelevant steps!
    relevant = [s for s in schemes if evaluate_scheme(s, profile)['status'] in ('eligible', 'near_miss')]
    if not relevant:
        relevant = [s for s in schemes if s['scheme_id'] in ('eshram', 'pmsby', 'pm-sym')]
    steps = build_roadmap(relevant)
    if profile.get('has_bank_account') is True:
        steps = [step for step in steps if step['id'] != 'open_bank']
    return steps

def _results_for_session(session) -> list[dict]:
    schemes = load_schemes()
    return [
        {
            'member_id': member.member_id,
            'relation': member.relation,
            'confirmed_facts': member.confirmed,
            'pending_facts': member.pending,
            'results': [evaluate_scheme(scheme, member.confirmed) for scheme in schemes],
            'actions': {
                'unlock_suggestions': unlock_suggestions(schemes, member.confirmed),
                'roadmap': _smart_roadmap(schemes, member.confirmed),
            },
        }
        for member in session.members.values()
    ]

def _session_payload(session, member: Member, lang: str = 'en') -> dict:
    store.persist(session)
    schemes = load_schemes()
    nxt = _next_prompt(member, schemes, lang) if not member.pending else {
        'next_fact': next(iter(member.pending)),
        'next_question': None,
        'next_question_simple': None,
        'question_count': len(member.asked),
        'complete': False,
    }
    return {
        'session_id': session.session_id,
        'member_id': member.member_id,
        'active_member_id': session.active_member_id,
        'relation': member.relation,
        'confirmed_facts': member.confirmed,
        'pending_facts': member.pending,
        'results': _results_for_session(session),
        **nxt,
    }

@app.get('/health')
def health():
    return {'status': 'ok', 'mode': 'local-first', 'version': '1.0.0'}

@app.get('/speech/status')
def speech_health():
    status = speech_status()
    status['neural_tts'] = tts_available()
    status['tts_voices'] = TTS_VOICES
    return status

@app.post('/speech/transcribe')
async def speech_transcribe(request: Request):
    return transcribe_bytes(await request.body(), request.headers.get('x-language'))

@app.post('/tts')
async def tts(request: TTSRequest):
    audio = await synthesize_mp3(request.text, request.language, request.rate)
    if audio:
        return Response(content=audio, media_type='audio/mpeg', headers={'X-TTS-Mode': 'edge_tts'})
    return {
        'ok': False,
        'mode': 'browser_speech_fallback',
        'text': request.text,
        'language': request.language,
        'message': 'Neural TTS unavailable; browser speech is the labelled fallback.',
    }

@app.get('/schemes')
def schemes():
    return [
        {
            'scheme_id': s['scheme_id'],
            'name': s['name'],
            'source_url': s['source_url'],
            'portal_url': s.get('portal_url'),
            'last_verified': s['last_verified'],
            'review_by': s.get('review_by'),
            'reviewer': s.get('reviewer'),
            'verified': s.get('verified', True),
            'documents': s.get('documents', []),
        }
        for s in load_schemes()
    ]

@app.post('/evaluate')
def evaluate(request: EvaluationRequest):
    return {'results': [evaluate_scheme(s, request.profile) for s in load_schemes()]}

@app.post('/faq')
def faq(request: FAQRequest):
    return answer_faq(request.question, request.language)

@app.post('/session')
def start_session(language: str = 'en'):
    session = store.create()
    member = _active_member(session)
    payload = _session_payload(session, member, language)
    payload['type'] = 'session_started'
    return payload

@app.get('/session/{session_id}')
def get_session(session_id: str, language: str = 'en'):
    session = _session_or_404(session_id)
    member = _active_member(session)
    return _session_payload(session, member, language)

RELATION_HI = {
    'father': 'पिता',
    'mother': 'माँ',
    'sister': 'बहन',
    'brother': 'भाई',
    'daughter': 'बेटी',
    'son': 'बेटा',
    'spouse': 'जीवनसाथी',
}

RELATION_POSS_HI = {
    'father': 'आपके पिता',
    'mother': 'आपकी माँ',
    'sister': 'आपकी बहन',
    'brother': 'आपके भाई',
    'daughter': 'आपकी बेटी',
    'son': 'आपके बेटे',
    'spouse': 'आपके जीवनसाथी',
}

THIRD_PERSON_QUESTIONS = {
    'en': {
        'age': 'How old is your {rel}? Please tell me their completed age in years.',
        'monthly_income': "What is your {rel}'s monthly income in rupees?",
        'annual_family_income': "What is your household's annual income in rupees?",
        'category': 'Which category does your {rel} belong to: SC, ST, OBC, EBC, DNT or General?',
        'is_student': 'Is your {rel} currently studying in college or a post-matric course?',
        'is_unorganised_worker': 'Does your {rel} work in an unorganised job like construction, delivery, driving, domestic work, or daily wages?',
        'occupation': 'What kind of work does your {rel} do?',
        'is_epf_esic_member': 'Is your {rel} currently covered under EPFO (PF) or ESIC?',
        'is_nps_member': 'Does your {rel} have a National Pension System (NPS) account?',
        'is_income_tax_payer': 'Does your {rel} pay income tax?',
        'has_bank_account': 'Does your {rel} have a savings bank account or post office savings account?',
        'confirm': {
            'age': "You said your {rel}'s age is {value} years. Is that correct?",
            'monthly_income': "You said your {rel}'s monthly income is ₹{value}. Is that correct?",
            'annual_family_income': "You said your household's annual income is ₹{value}. Is that correct?",
            'category': "You said your {rel}'s category is {value}. Is that correct?",
        },
        'simple': {
            'age': "Your {rel}'s age in years?",
            'monthly_income': "Your {rel}'s monthly earning?",
            'annual_family_income': 'Yearly family earning?',
            'category': "Your {rel}'s category?",
            'is_student': 'Is your {rel} in college?',
            'is_unorganised_worker': 'Unorganised or daily wage work for your {rel}?',
            'is_epf_esic_member': 'Does your {rel} have PF or ESIC?',
            'is_nps_member': 'Does your {rel} have NPS?',
            'is_income_tax_payer': 'Does your {rel} pay income tax?',
            'has_bank_account': 'Does your {rel} have a bank account?',
        },
    },
    'hi': {
        'age': '{rel_poss} की पूरी उम्र कितनी है? कृपया साल में बताएं।',
        'monthly_income': '{rel_poss} की महीने की कमाई कितनी है? जैसे: चौदह हज़ार रुपये।',
        'annual_family_income': 'आपके परिवार की सालाना आय कितनी है? जैसे: दो लाख रुपये।',
        'category': '{rel_poss} किस वर्ग में आते हैं: SC, ST, OBC, EBC, DNT या General?',
        'is_student': 'क्या {rel_poss} अभी कॉलेज या किसी पोस्ट-मैट्रिक कोर्स में पढ़ रहे हैं?',
        'is_unorganised_worker': 'क्या {rel_poss} निर्माण, डिलीवरी, ड्राइविंग, घरेलू काम या दिहाड़ी जैसा असंगठित काम करते हैं?',
        'occupation': '{rel_poss} किस तरह का काम करते हैं?',
        'is_epf_esic_member': 'क्या {rel_poss} का EPFO (पीएफ) या ESIC खाता है?',
        'is_nps_member': 'क्या {rel_poss} का राष्ट्रीय पेंशन प्रणाली (NPS) खाता है?',
        'is_income_tax_payer': 'क्या {rel_poss} आयकर (इनकम टैक्स) भरते हैं?',
        'has_bank_account': 'क्या {rel_poss} के पास बचत बैंक खाता या डाकघर खाता है?',
        'confirm': {
            'age': 'आपने {rel_poss} की उम्र {value} साल बताई। क्या यह सही है?',
            'monthly_income': 'आपने {rel_poss} की महीने की कमाई ₹{value} बताई। क्या यह सही है?',
            'annual_family_income': 'आपने परिवार की सालाना आय ₹{value} बताई। क्या यह सही है?',
            'category': 'आपने {rel_poss} का वर्ग {value} बताया। क्या यह सही है?',
        },
        'simple': {
            'age': '{rel_poss} की उम्र?',
            'monthly_income': '{rel_poss} की महीने की कमाई?',
            'annual_family_income': 'परिवार की सालाना आय?',
            'category': '{rel_poss} का वर्ग?',
            'is_student': 'क्या {rel_poss} कॉलेज में हैं?',
            'is_unorganised_worker': 'क्या {rel_poss} असंगठित काम करते हैं?',
            'is_epf_esic_member': 'क्या {rel_poss} के पास पीएफ/ESIC है?',
            'is_nps_member': 'क्या {rel_poss} का NPS है?',
            'is_income_tax_payer': 'क्या {rel_poss} टैक्स भरते हैं?',
            'has_bank_account': 'क्या {rel_poss} का बैंक खाता है?',
        },
    },
}

def _question_for_member(fact: str, relation: str, lang: str = 'en', simple: bool = False) -> str:
    code = 'hi' if lang == 'hi' else 'en'
    if relation and relation != 'self':
        bank = THIRD_PERSON_QUESTIONS[code]
        pool = bank['simple'] if simple else bank
        template = pool.get(fact)
        if template:
            return template.format(
                rel=relation,
                rel_poss=RELATION_POSS_HI.get(relation, f'आपके {relation}'),
            )
    tpl = load_templates(code)
    if simple:
        return tpl.get('simple', {}).get(fact, tpl.get(fact, tpl.get('occupation', '')))
    return tpl.get(fact, tpl.get('occupation', ''))

def _create_household_member(session, relation: str, prefill: dict | None, lang: str = 'en') -> dict:
    member_id = f'm{len(session.members) + 1}'
    inherited = {}
    for existing in session.members.values():
        for shared_key in SHARED_HOUSEHOLD_FACTS:
            if shared_key in existing.confirmed and shared_key not in inherited:
                inherited[shared_key] = existing.confirmed[shared_key]
    initial_confirmed = dict(inherited)
    for k, v in (prefill or {}).items():
        if not str(k).startswith('_') and k not in CRITICAL_FACTS:
            initial_confirmed[k] = v
    new_member = Member(member_id, relation, confirmed=initial_confirmed)
    for k, v in (prefill or {}).items():
        if k in CRITICAL_FACTS:
            new_member.pending[k] = v
    session.members[member_id] = new_member
    session.active_member_id = member_id
    session.pending_household = None
    payload = _session_payload(session, new_member, lang)
    payload['inherited_facts'] = list(inherited.keys())
    return payload

@app.post('/session/{session_id}/text')
def session_text(session_id: str, request: TextRequest):
    session = _session_or_404(session_id)
    member = _active_member(session, request.member_id)
    lang = 'hi' if request.language == 'hi' else 'en'
    all_schemes = load_schemes()
    text = request.text.strip()

    # 1. Warm conversational intents: greetings, thanks, ok, help, bye (never say "couldn't catch" to "hello"!)
    lower_clean = text.lower().strip('!.,? ')
    if not member.pending and not session.pending_household:
        tpl = load_templates(lang)
        q_fact = member.current_fact or next_fact(all_schemes, member.confirmed, [], member.declined)
        q_text = _question_for_member(q_fact, member.relation, lang, simple=False) if q_fact else tpl.get('complete', '')
        greeting_words = ('hi', 'hii', 'hiii', 'helo', 'hello', 'helloo', 'hey', 'heyy', 'namaste', 'namaskar', 'pranam', 'salaam', 'salam', 'good morning', 'good afternoon', 'good evening', 'नमस्ते', 'नमस्कार', 'हैलो', 'हेलो', 'हाय', 'प्रणाम', 'सलाम')
        thanks_words = ('thanks', 'thank you', 'thx', 'ty', 'shukriya', 'dhanyawad', 'dhanyavaad', 'धन्यवाद', 'शुक्रिया', 'थैंक्यू')
        help_words = ('help', 'madad', 'start', 'begin', 'what can you do', 'menu', 'मदद', 'सहायता', 'शुरू')
        ok_words = ('ok', 'okay', 'oky', 'achha', 'accha', 'theek hai', 'thik hai', 'sure', 'ready', 'alright', 'fine', 'ठीक है', 'अच्छा')
        bye_words = ('bye', 'goodbye', 'alvida', 'see you', 'बाय', 'अलविदा')

        if lower_clean in greeting_words or any(lower_clean.startswith(g + ' ') and len(lower_clean.split()) <= 3 for g in greeting_words):
            greet = (
                'नमस्ते! मैं आपकी मदद के लिए तैयार हूँ। आइए कुछ आसान सवालों से शुरू करते हैं:'
                if lang == 'hi'
                else 'Namaste! Happy to help you find government schemes you qualify for. Let us start with a quick question:'
            )
            payload = _session_payload(session, member, lang)
            payload['type'] = 'greeting_reply'
            payload['spoken_text'] = f'{greet} {q_text}'.strip()
            return payload
        if lower_clean in thanks_words or (len(lower_clean.split()) <= 3 and any(w in lower_clean for w in thanks_words)):
            msg = (
                'आपका स्वागत है! आप "मेरे लाभ" में कागज़ों की सूची देख सकते हैं या परिवार के किसी और सदस्य की जाँच कर सकते हैं।'
                if lang == 'hi'
                else 'You are welcome! You can check your document checklist under My Benefits or check another family member anytime.'
            )
            payload = _session_payload(session, member, lang)
            payload['type'] = 'smalltalk_reply'
            payload['spoken_text'] = msg
            return payload
        if lower_clean in help_words:
            msg = (
                f'मैं 5 सरकारी योजनाओं की जाँच कर सकता हूँ — ई-श्रम, PM-SYM, अटल पेंशन (APY), PMSBY और PM-YASASVI छात्रवृत्ति। {q_text}'
                if lang == 'hi'
                else f'I can check 5 official schemes — e-Shram, PM-SYM, APY, PMSBY, and PM-YASASVI scholarship. {q_text}'
            )
            payload = _session_payload(session, member, lang)
            payload['type'] = 'smalltalk_reply'
            payload['spoken_text'] = msg.strip()
            return payload
        if lower_clean in ok_words:
            msg = (
                f'बहुत अच्छा! {q_text}' if lang == 'hi' else f'Great! {q_text}'
            )
            payload = _session_payload(session, member, lang)
            payload['type'] = 'smalltalk_reply'
            payload['spoken_text'] = msg.strip()
            return payload
        if lower_clean in bye_words:
            msg = (
                'धन्यवाद! जाने से पहले "शेयर / QR" से अपना सारांश सहेज लें ताकि CSC पर काम आसान हो।'
                if lang == 'hi'
                else 'Take care! Before leaving, tap Share / QR to save your checklist for your CSC visit.'
            )
            payload = _session_payload(session, member, lang)
            payload['type'] = 'smalltalk_reply'
            payload['spoken_text'] = msg
            return payload

    # 1b. Handle "why?" / "kyun?" without losing session state
    if is_why_question(text):
        fact = member.current_fact or next_fact(all_schemes, member.confirmed, [], member.declined) or 'age'
        explanation = why_for_fact(all_schemes, fact, lang)
        tpl = load_templates(lang)
        return {
            'type': 'why_explanation',
            'fact': fact,
            'spoken_text': explanation,
            'next_fact': fact,
            'next_question': _question_for_member(fact, member.relation, lang, simple=False),
            'next_question_simple': _question_for_member(fact, member.relation, lang, simple=True),
            'confirmed_facts': member.confirmed,
            'pending_facts': member.pending,
            'results': _results_for_session(session),
        }

    # 2. If a critical fact is pending confirmation, allow bare spoken yes/no directly
    # (If the user says "no, 24" with a correction value, fall through to extract the new value!)
    if member.pending:
        yn = parse_yes_no(text)
        pending_fact = next(iter(member.pending))
        has_digits = any(ch.isdigit() for ch in text)
        if yn is not None and len(text.split()) <= 4 and not has_digits:
            value = member.pending.pop(pending_fact)
            if yn:
                member.confirmed[pending_fact] = value
                if pending_fact in SHARED_HOUSEHOLD_FACTS:
                    for other in session.members.values():
                        if other.member_id != member.member_id and pending_fact not in other.confirmed:
                            other.confirmed[pending_fact] = value
            # If another critical fact is still waiting in queue, ask confirmation for it next!
            if member.pending:
                next_critical = next(iter(member.pending))
                return {
                    'type': 'confirmation_required',
                    'fact': next_critical,
                    'value': member.pending[next_critical],
                    'spoken_text': _confirmation_text(next_critical, member.pending[next_critical], lang, member.relation),
                    'confirmed_facts': member.confirmed,
                    'pending_facts': member.pending,
                    'results': _results_for_session(session),
                    'question_count': len(member.asked),
                    'confirmation_handled': {'fact': pending_fact, 'confirmed': yn},
                }
            payload = _session_payload(session, member, lang)
            payload['type'] = 'turn_complete'
            payload['confirmation_handled'] = {'fact': pending_fact, 'confirmed': yn}
            return payload
        if yn is False and has_digits:
            # User corrected the pending value inline (e.g. "no, 24") — clear old pending so new one extracts cleanly
            member.pending.pop(pending_fact, None)
            member.current_fact = pending_fact

    # 2b. If Haq just asked whether to add a household member, handle spoken/typed yes/no!
    if session.pending_household and not member.pending:
        yn = parse_yes_no(text)
        if yn is not None and len(text.split()) <= 5:
            pending_hh = session.pending_household
            session.pending_household = None
            if yn:
                payload = _create_household_member(session, pending_hh['relation'], pending_hh.get('prefill'), lang)
                payload['type'] = 'member_added'
                payload['added_relation'] = pending_hh['relation']
                rel_hi = RELATION_HI.get(pending_hh['relation'], pending_hh['relation'])
                ack = (
                    f'{rel_hi} के लिए नया प्रोफ़ाइल बना दिया गया है।'
                    if lang == 'hi'
                    else f'Created a new profile for your {pending_hh["relation"]}.'
                )
                payload['spoken_text'] = f'{ack} {payload.get("next_question") or ""}'.strip()
                return payload
            payload = _session_payload(session, member, lang)
            payload['type'] = 'turn_complete'
            payload['household_declined'] = True
            return payload

    # 3. Check for household member mention ("my sister is in college")
    mentioned_relation = detect_household_mention(text)

    # 4. Deterministic fact extraction (uses currently asked fact as context)
    extracted = extract_facts(text, asked_fact=member.current_fact)
    clean_extracted = {k: v for k, v in extracted.items() if not k.startswith('_')}

    # 5. If no facts extracted and looks like a follow-up question, route to grounded FAQ
    if not clean_extracted and not mentioned_relation and is_faq_question(text):
        faq_result = answer_faq(text, lang)
        payload = _session_payload(session, member, lang)
        payload['type'] = 'faq_answer'
        payload['spoken_text'] = faq_result['answer']
        payload['faq'] = faq_result
        return payload

    # 6. If the user is talking about a DIFFERENT household member (e.g. "my sister is in college"),
    # do NOT pollute the active member's profile! Pass extracted facts as prefill for the new profile.
    if mentioned_relation and mentioned_relation != member.relation:
        session.pending_household = {'relation': mentioned_relation, 'prefill': clean_extracted}
        response = _session_payload(session, member, lang)
        response['type'] = 'household_suggestion'
        response['suggested_relation'] = mentioned_relation
        response['suggested_facts'] = clean_extracted
        rel_hi = RELATION_HI.get(mentioned_relation, mentioned_relation)
        response['spoken_text'] = (
            f'आपने अपने परिवार के सदस्य ({rel_hi}) का ज़िक्र किया! क्या मैं उनके लिए अलग प्रोफ़ाइल बनाकर योजनाओं की जाँच करूँ?'
            if lang == 'hi'
            else f'You mentioned your {mentioned_relation}. Would you like me to create a separate profile to check schemes for them?'
        )
        return response

    # 7. Store non-critical facts; queue ALL critical facts for read-back confirmation
    for fact, value in clean_extracted.items():
        if fact in CRITICAL_FACTS:
            member.pending[fact] = value
        else:
            member.confirmed[fact] = value

    if member.pending:
        first_critical = next(iter(member.pending))
        return {
            'type': 'confirmation_required',
            'fact': first_critical,
            'value': member.pending[first_critical],
            'spoken_text': _confirmation_text(first_critical, member.pending[first_critical], lang, member.relation),
            'confirmed_facts': member.confirmed,
            'pending_facts': member.pending,
            'results': _results_for_session(session),
            'question_count': len(member.asked),
        }

    payload = _session_payload(session, member, lang)
    payload['type'] = 'turn_complete'
    payload['extracted'] = clean_extracted
    if not clean_extracted:
        payload['spoken_text'] = (
            'मुझे यह साफ़ समझ नहीं आया। कृपया नीचे दिए गए बटन दबाएं या दोबारा बताएं।'
            if lang == 'hi'
            else 'I could not catch a clear answer. You can tap one of the quick buttons below or try again.'
        )
    return payload

@app.post('/session/{session_id}/fact')
def set_fact(session_id: str, request: FactRequest):
    session = _session_or_404(session_id)
    member = _active_member(session, request.member_id)
    lang = 'hi' if request.language == 'hi' else 'en'
    if request.value is None or request.value == '':
        member.confirmed.pop(request.fact, None)
        member.pending.pop(request.fact, None)
    else:
        member.confirmed[request.fact] = request.value
        member.pending.pop(request.fact, None)
        if request.fact in member.declined:
            member.declined.remove(request.fact)
        if request.fact in SHARED_HOUSEHOLD_FACTS:
            for other in session.members.values():
                if other.member_id != member.member_id and request.fact not in other.confirmed:
                    other.confirmed[request.fact] = request.value
    payload = _session_payload(session, member, lang)
    payload['type'] = 'turn_complete'
    return payload

@app.post('/session/{session_id}/confirm')
def confirm_fact(session_id: str, request: ConfirmRequest):
    session = _session_or_404(session_id)
    member = _active_member(session, request.member_id)
    lang = 'hi' if request.language == 'hi' else 'en'
    if request.fact not in member.pending:
        raise HTTPException(status_code=400, detail='no pending fact')
    value = member.pending.pop(request.fact)
    if request.confirmed:
        member.confirmed[request.fact] = value
        if request.fact in SHARED_HOUSEHOLD_FACTS:
            for other in session.members.values():
                if other.member_id != member.member_id and request.fact not in other.confirmed:
                    other.confirmed[request.fact] = value
    # When user says "No, change", do NOT permanently decline — let Haq re-ask so they can correct it.
    # If another critical fact is still waiting in queue, ask confirmation for it next!
    if member.pending:
        next_critical = next(iter(member.pending))
        return {
            'type': 'confirmation_required',
            'fact': next_critical,
            'value': member.pending[next_critical],
            'spoken_text': _confirmation_text(next_critical, member.pending[next_critical], lang, member.relation),
            'confirmed_facts': member.confirmed,
            'pending_facts': member.pending,
            'results': _results_for_session(session),
            'question_count': len(member.asked),
        }
    payload = _session_payload(session, member, lang)
    payload['type'] = 'turn_complete'
    return payload

@app.get('/session/{session_id}/results')
def session_results(session_id: str):
    session = _session_or_404(session_id)
    return {'session_id': session_id, 'active_member_id': session.active_member_id, 'members': _results_for_session(session)}

@app.post('/session/{session_id}/member')
def add_member(session_id: str, request: MemberRequest):
    session = _session_or_404(session_id)
    return _create_household_member(session, request.relation, request.prefill, request.language)

@app.post('/session/{session_id}/member/select')
def select_member(session_id: str, request: SelectMemberRequest):
    session = _session_or_404(session_id)
    if request.member_id not in session.members:
        raise HTTPException(status_code=404, detail='member not found')
    member = _active_member(session, request.member_id)
    return _session_payload(session, member, request.language)

@app.get('/session/{session_id}/summary')
def session_summary(session_id: str, language: str = 'en'):
    session = _session_or_404(session_id)
    is_hi = language == 'hi'
    lines = (
        ['हक़ — सत्यापित लाभ मार्गदर्शन सारांश', 'यह केवल मार्गदर्शन है, सरकारी अंतिम फ़ैसला नहीं।', '']
        if is_hi
        else ['Haq — Verified Benefits Guidance Summary', 'Guidance only, not an official government decision.', '']
    )
    total_eligible = 0
    total_near_miss = 0
    for item in _results_for_session(session):
        eligible = [r for r in item['results'] if r['status'] == 'eligible']
        near = [r for r in item['results'] if r['status'] == 'near_miss']
        total_eligible += len(eligible)
        total_near_miss += len(near)
        if is_hi:
            lines.append(f'सदस्य ({item["relation"]}): {len(eligible)} पात्र योजनाएं, {len(near)} नज़दीकी चूक')
        else:
            lines.append(f'Member ({item["relation"]}): {len(eligible)} eligible result(s), {len(near)} near-miss')
        for r in eligible:
            missing_docs = [d['id'].replace('_', ' ') for d in r.get('document_status', []) if d['status'] == 'missing']
            s_name = r['name'].get('hi' if is_hi else 'en', r['name'].get('en', r['scheme_id']))
            lines.append(f'  ✓ {s_name} ({r.get("last_verified")})')
            if missing_docs:
                lines.append(f'    {"साथ ले जाएं" if is_hi else "Carry"}: {", ".join(missing_docs)}')
            if r.get('source_url'):
                lines.append(f'    {"स्रोत" if is_hi else "Source"}: {r["source_url"]}')
        for r in near:
            nm = r.get('near_miss') or {}
            s_name = r['name'].get('hi' if is_hi else 'en', r['name'].get('en', r['scheme_id']))
            lines.append(f'  ~ {s_name}: {"नज़दीकी चूक" if is_hi else "near-miss"} ({nm.get("gap")} {nm.get("unit") or ""})')
        lines.append('')
    lines.append('हक़ आधार नंबर, नाम या फ़ोन नंबर सहेजता नहीं है।' if is_hi else 'No Aadhaar numbers, names, or phone numbers are stored in Haq.')
    text = '\n'.join(lines).strip()
    return {
        'session_id': session_id,
        'text': text,
        'whatsapp_url': f'https://wa.me/?text={quote(text)}',
        'totals': {'members': len(session.members), 'eligible': total_eligible, 'near_miss': total_near_miss},
    }

@app.get('/mock-status/{scheme_id}')
def mock_status(scheme_id: str, language: str = 'en'):
    is_hi = language == 'hi'
    return {
        'mock': True,
        'scheme_id': scheme_id,
        'reference_id': f'DEMO-{scheme_id.upper()}-0042',
        'stage': 'दस्तावेज़ सत्यापन (डेमो)' if is_hi else 'Document verification (MOCK preview)',
        'message': (
            'यह केवल डेमो प्रीव्यू है — वास्तविक सरकारी पोर्टल से जुड़ा नहीं है। असली स्थिति आधिकारिक पोर्टल पर देखें।'
            if is_hi
            else 'Clearly labelled mock preview — not connected to live government portals. Check official portals for real status.'
        ),
    }

@app.post('/session/{session_id}/document')
def document_update(session_id: str, request: DocumentRequest):
    session = _session_or_404(session_id)
    member = _active_member(session, request.member_id)
    documents = set(member.confirmed.get('documents_have', []))
    if request.have:
        documents.add(request.document_id)
    else:
        documents.discard(request.document_id)
    member.confirmed['documents_have'] = sorted(documents)
    store.persist(session)
    return {'documents_have': member.confirmed['documents_have'], 'results': _results_for_session(session)}

@app.get('/session/{session_id}/actions')
def session_actions(session_id: str):
    session = _session_or_404(session_id)
    member = _active_member(session)
    all_schemes = load_schemes()
    return {'unlock_suggestions': unlock_suggestions(all_schemes, member.confirmed), 'roadmap': build_roadmap(all_schemes)}

@app.post('/session/{session_id}/what-if')
def session_what_if(session_id: str, request: WhatIfRequest):
    session = _session_or_404(session_id)
    member = _active_member(session, request.member_id)
    profile = dict(member.confirmed)
    profile[request.fact] = request.value
    return {'hypothetical': {request.fact: request.value}, 'results': [evaluate_scheme(scheme, profile) for scheme in load_schemes()]}

class ImportQRRequest(BaseModel):
    qr_text: str
    language: str = 'en'

@app.post('/session/{session_id}/import-qr')
def session_import_qr(session_id: str, request: ImportQRRequest):
    session = _session_or_404(session_id)
    try:
        raw = base64.urlsafe_b64decode(request.qr_text.strip().encode()).decode('utf-8')
        data = json.loads(raw)
        incoming = data.get('members', [])
        if not isinstance(incoming, list) or not incoming:
            raise ValueError('No members found in QR payload')
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f'Invalid Haq QR code: {exc}') from exc

    allowed_facts = {'age', 'state', 'category', 'occupation', 'is_student', 'is_unorganised_worker', 'has_bank_account'}
    session.members.clear()
    for idx, item in enumerate(incoming):
        mid = f'm{idx + 1}'
        rel = str(item.get('relation', 'self'))
        facts = {k: v for k, v in (item.get('facts') or {}).items() if k in allowed_facts}
        session.members[mid] = Member(mid, rel, confirmed=facts)
    session.active_member_id = 'm1'
    payload = _session_payload(session, session.members['m1'], request.language)
    payload['imported_members'] = len(session.members)
    return payload

@app.get('/session/{session_id}/qr')
def session_qr(session_id: str):
    session = _session_or_404(session_id)
    payload = {
        'version': 1,
        'session_id': session_id,
        'members': [
            {
                'member_id': m.member_id,
                'relation': m.relation,
                'facts': {k: v for k, v in m.confirmed.items() if k in {'age', 'state', 'category', 'occupation', 'is_student', 'is_unorganised_worker'}},
            }
            for m in session.members.values()
        ],
    }
    encoded = base64.urlsafe_b64encode(json.dumps(payload, separators=(',', ':')).encode()).decode()
    return {'payload': payload, 'qr_text': encoded, 'expires_in_seconds': 1800}

@app.post('/session/{session_id}/reset')
def reset_session(session_id: str):
    _session_or_404(session_id)
    store.reset(session_id)
    return {'reset': True, 'session_id': session_id}

@app.get('/proof/personas')
def proof_personas():
    from persona_runner import run as run_personas
    rows = run_personas()
    return {
        'total': len(rows),
        'passed': sum(1 for r in rows if r['pass']),
        'failed': sum(1 for r in rows if not r['pass']),
        'rows': rows,
    }

@app.get('/proof/benchmark')
def proof_benchmark():
    from benchmark import run as run_benchmark
    return run_benchmark()

@app.post('/studio/validate')
def studio_validate(request: StudioRequest):
    return validate_for_studio(request.rule)

@app.post('/studio/export')
def studio_export(request: StudioRequest):
    validation = validate_for_studio(request.rule)
    return {'exported': validation['valid'], 'validation': validation, 'format': 'json'}

@app.post('/review')
def report_wrong_answer(request: ReviewRequest):
    append_review(ROOT, request.model_dump())
    return {'queued': True}

@app.get('/operator/metrics')
def operator_metrics():
    matched: dict[str, int] = {}
    near_miss: dict[str, int] = {}
    missing_docs: dict[str, int] = {}
    total_members = 0
    schemes = load_schemes()
    for session in store.sessions.values():
        for member in session.members.values():
            total_members += 1
            for result in [evaluate_scheme(scheme, member.confirmed) for scheme in schemes]:
                if result['status'] == 'eligible':
                    matched[result['scheme_id']] = matched.get(result['scheme_id'], 0) + 1
                    for doc in result.get('document_status', []):
                        if doc['status'] == 'missing':
                            missing_docs[doc['id']] = missing_docs.get(doc['id'], 0) + 1
                elif result['status'] == 'near_miss':
                    near_miss[result['scheme_id']] = near_miss.get(result['scheme_id'], 0) + 1
    return {
        'sessions': len(store.sessions),
        'members': total_members,
        'matched_schemes': matched,
        'near_miss_schemes': near_miss,
        'common_missing_documents': missing_docs,
        'privacy': 'anonymous in-memory aggregate',
    }
