from fastapi.testclient import TestClient
from app.api import app
from app.engine import evaluate_scheme
from app.extractor import extract_facts, detect_household_mention
from app.faq import answer_faq

client = TestClient(app)

def new_session():
    return client.post('/session').json()

def test_multi_fact_extraction_queues_all_critical_facts():
    s = new_session()
    sid = s['session_id']
    r = client.post(f'/session/{sid}/text', json={
        'text': 'Main 24 saal ka construction worker hoon, mahine ka 14 hazaar kamata hoon, OBC hoon, no EPF, no tax',
        'language': 'hi',
    }).json()
    assert r['type'] == 'confirmation_required'
    assert r['pending_facts']['age'] == 24
    assert r['pending_facts']['monthly_income'] == 14000
    assert r['pending_facts']['category'] == 'OBC'
    assert 'age' not in r['confirmed_facts']
    assert 'monthly_income' not in r['confirmed_facts']
    assert r['confirmed_facts']['is_unorganised_worker'] is True
    assert r['confirmed_facts']['is_epf_esic_member'] is False
    assert r['confirmed_facts']['is_income_tax_payer'] is False

    # Confirming one critical fact prompts for the next pending one
    second = client.post(f'/session/{sid}/confirm', json={'fact': 'age', 'confirmed': True, 'language': 'hi'}).json()
    assert second['type'] == 'confirmation_required'
    assert 'age' in second['confirmed_facts']
    assert second['fact'] in {'monthly_income', 'category'}

def test_why_question_explains_scheme_without_losing_state():
    s = new_session()
    sid = s['session_id']
    r = client.post(f'/session/{sid}/text', json={'text': 'kyun?', 'language': 'hi'}).json()
    assert r['type'] == 'why_explanation'
    assert r['spoken_text']
    assert r['next_question']

def test_faq_answers_grounded_and_refuses_unknown():
    good = answer_faq('Is e-Shram registration free?', 'en')
    assert good['answered'] is True
    assert good['fallback_to_csc'] is False
    assert good['source_url'] == 'https://www.eshram.gov.in/faqs'

    bad = answer_faq('Will I win the cricket world cup tomorrow?', 'en')
    assert bad['answered'] is False
    assert bad['fallback_to_csc'] is True
    assert 'CSC' in bad['answer']

def test_household_mention_detected_and_shared_income_inherited():
    assert detect_household_mention('My sister is in college') == 'sister'
    assert detect_household_mention('Meri behen college mein hai') == 'sister'

    s = new_session()
    sid = s['session_id']
    client.post(f'/session/{sid}/fact', json={'fact': 'annual_family_income', 'value': 180000})
    m2 = client.post(f'/session/{sid}/member', json={'relation': 'sister'}).json()
    assert m2['member_id'] == 'm2'
    assert m2['confirmed_facts']['annual_family_income'] == 180000
    assert 'annual_family_income' in m2['inherited_facts']

def test_summary_includes_whatsapp_url_and_totals():
    s = new_session()
    sid = s['session_id']
    client.post(f'/session/{sid}/fact', json={'fact': 'age', 'value': 24})
    client.post(f'/session/{sid}/fact', json={'fact': 'is_unorganised_worker', 'value': True})
    client.post(f'/session/{sid}/fact', json={'fact': 'is_epf_esic_member', 'value': False})
    client.post(f'/session/{sid}/fact', json={'fact': 'is_income_tax_payer', 'value': False})
    summary = client.get(f'/session/{sid}/summary').json()
    assert summary['whatsapp_url'].startswith('https://wa.me/?text=')
    assert summary['totals']['eligible'] >= 1

def test_proof_personas_endpoint_returns_30_of_30():
    data = client.get('/proof/personas').json()
    assert data['total'] == 30
    assert data['passed'] == 30
    assert data['failed'] == 0

def test_near_miss_includes_unit():
    scheme = {
        'scheme_id': 'demo',
        'conditions': [{'id': 'income', 'fact': 'monthly_income', 'op': 'lte', 'value': 15000, 'mandatory': True, 'near_miss_margin': 5000}],
    }
    res = evaluate_scheme(scheme, {'monthly_income': 16000})
    assert res['status'] == 'near_miss'
    assert res['near_miss'] == {'condition': 'income', 'gap': 1000, 'unit': 'INR'}

def test_unknown_fact_never_becomes_not_eligible_property():
    scheme = {
        'scheme_id': 'prop',
        'conditions': [
            {'id': 'age', 'fact': 'age', 'op': 'between', 'value': [18, 40], 'mandatory': True},
            {'id': 'income', 'fact': 'monthly_income', 'op': 'lte', 'value': 15000, 'mandatory': True},
        ],
    }
    assert evaluate_scheme(scheme, {})['status'] == 'insufficient_information'
    assert evaluate_scheme(scheme, {'age': 25})['status'] == 'insufficient_information'
    assert evaluate_scheme(scheme, {'monthly_income': 12000})['status'] == 'insufficient_information'

def test_extractor_rejects_impossible_age():
    facts = extract_facts('I am 150 years old', asked_fact='age')
    assert 'age' not in facts

def test_devanagari_hindi_speech_parsing():
    facts = extract_facts('मैं २४ साल का मज़दूर हूँ, महीने की कमाई चौदह हज़ार है, बैंक खाता है, पीएफ नहीं है, टैक्स नहीं भरता')
    assert facts['age'] == 24
    assert facts['monthly_income'] == 14000
    assert facts['is_unorganised_worker'] is True
    assert facts['has_bank_account'] is True
    assert facts['is_epf_esic_member'] is False
    assert facts['is_income_tax_payer'] is False

def test_household_mention_does_not_pollute_active_member():
    s = new_session()
    sid = s['session_id']
    r = client.post(f'/session/{sid}/text', json={'text': 'मेरी बहन कॉलेज में पढ़ रही है', 'language': 'hi'}).json()
    assert r['type'] == 'household_suggestion'
    assert r['suggested_relation'] == 'sister'
    assert r['suggested_facts']['is_student'] is True
    assert 'is_student' not in r['confirmed_facts']

    m2 = client.post(f'/session/{sid}/member', json={'relation': 'sister', 'language': 'hi', 'prefill': r['suggested_facts']}).json()
    assert m2['confirmed_facts']['is_student'] is True

def test_apy_and_pmsby_rules_and_tax_exclusion():
    import json
    from pathlib import Path
    rules_dir = Path(__file__).parents[1] / 'rules'
    apy = json.loads((rules_dir / 'apy.json').read_text(encoding='utf-8'))
    pmsby = json.loads((rules_dir / 'pmsby.json').read_text(encoding='utf-8'))

    assert evaluate_scheme(apy, {'age': 24, 'has_bank_account': True, 'is_income_tax_payer': False})['status'] == 'eligible'
    assert evaluate_scheme(apy, {'age': 24, 'has_bank_account': True, 'is_income_tax_payer': True})['status'] == 'not_eligible'
    assert evaluate_scheme(pmsby, {'age': 65, 'has_bank_account': True})['status'] == 'eligible'
    assert evaluate_scheme(pmsby, {'age': 72, 'has_bank_account': True})['status'] == 'near_miss'

def test_mock_status_is_clearly_labelled():
    data = client.get('/mock-status/eshram?language=hi').json()
    assert data['mock'] is True
    assert data['scheme_id'] == 'eshram'
    assert 'डेमो' in data['message']

def test_formatted_currency_and_decimal_lakh_not_split():
    assert extract_facts('₹14,000 per month')['monthly_income'] == 14000
    assert extract_facts('1.5 lakh')['monthly_income'] == 150000
    assert extract_facts('2.5 लाख')['monthly_income'] == 250000
    assert extract_facts('annual family income 2.5 लाख')['annual_family_income'] == 250000

def test_spoken_yes_advances_confirmation_queue():
    s = new_session()
    sid = s['session_id']
    client.post(f'/session/{sid}/text', json={'text': 'मैं 24 साल का मज़दूर हूँ, महीने की कमाई चौदह हज़ार है', 'language': 'hi'})
    r2 = client.post(f'/session/{sid}/text', json={'text': 'हाँ', 'language': 'hi'}).json()
    assert r2['type'] == 'confirmation_required'
    assert r2['confirmed_facts']['age'] == 24
    assert r2['fact'] == 'monthly_income'
    r3 = client.post(f'/session/{sid}/text', json={'text': 'सही है', 'language': 'hi'}).json()
    assert r3['confirmed_facts']['monthly_income'] == 14000
    assert r3['pending_facts'] == {}

def test_smart_roadmap_hides_open_bank_when_user_has_bank():
    s = new_session()
    sid = s['session_id']
    client.post(f'/session/{sid}/fact', json={'fact': 'age', 'value': 24})
    res = client.post(f'/session/{sid}/fact', json={'fact': 'has_bank_account', 'value': True}).json()
    step_ids = {st['id'] for st in res['results'][0]['actions']['roadmap']}
    assert 'open_bank' not in step_ids
    assert all(st.get('title_hi') for st in res['results'][0]['actions']['roadmap'])

def test_spoken_yes_and_no_after_household_suggestion():
    s = new_session()
    sid = s['session_id']
    r1 = client.post(f'/session/{sid}/text', json={'text': 'I want to check for my father', 'language': 'en'}).json()
    assert r1['type'] == 'household_suggestion'
    assert r1['suggested_relation'] == 'father'

    r2 = client.post(f'/session/{sid}/text', json={'text': 'yes', 'language': 'en'}).json()
    assert r2['type'] == 'member_added'
    assert r2['relation'] == 'father'
    assert r2['member_id'] == 'm2'
    assert r2['next_question']

    r3 = client.post(f'/session/{sid}/text', json={'text': 'also my mother', 'language': 'en'}).json()
    assert r3['type'] == 'household_suggestion'
    r4 = client.post(f'/session/{sid}/text', json={'text': 'no', 'language': 'en'}).json()
    assert r4['type'] == 'turn_complete'
    assert r4['household_declined'] is True
    assert r4['relation'] == 'father'

def test_hindi_household_suggestion_uses_hindi_relation_word():
    s = new_session()
    sid = s['session_id']
    r = client.post(f'/session/{sid}/text', json={'text': 'मेरे पिता 65 साल के हैं', 'language': 'hi'}).json()
    assert r['type'] == 'household_suggestion'
    assert 'पिता' in r['spoken_text']
    assert 'father' not in r['spoken_text']
    r_yes = client.post(f'/session/{sid}/text', json={'text': 'हाँ', 'language': 'hi'}).json()
    assert r_yes['type'] == 'member_added'
    assert r_yes['pending_facts']['age'] == 65

def test_optional_sqlite_session_persistence_and_ttl(tmp_path, monkeypatch):
    from app.session import SessionStore
    db = tmp_path / 'sessions.sqlite'
    monkeypatch.setenv('HAQ_SESSION_DB', str(db))
    monkeypatch.setenv('HAQ_SESSION_TTL_SECONDS', '300')
    s1 = SessionStore()
    created = s1.create()
    created.members['m1'].confirmed['age'] = 29
    s1.persist(created)

    # Simulate a backend restart with a fresh SessionStore reading the same DB
    s2 = SessionStore()
    loaded = s2.get(created.session_id)
    assert loaded.members['m1'].confirmed['age'] == 29
    s2.reset(created.session_id)
    assert s2._load(created.session_id) is None

def test_tts_rate_and_endpoint_contract():
    from app.tts import _rate_str
    assert _rate_str(0.75) == '-25%'
    assert _rate_str(1.0) == '+0%'
    assert _rate_str(2.0) == '+40%'
    res = client.post('/tts', json={'text': 'Hello', 'language': 'en', 'rate': 0.9})
    assert res.status_code == 200
    assert res.headers.get('content-type', '').startswith(('audio/mpeg', 'application/json'))

def test_inline_correction_on_pending_confirmation():
    s = new_session()
    sid = s['session_id']
    r1 = client.post(f'/session/{sid}/text', json={'text': 'I am 41 years old', 'language': 'en'}).json()
    assert r1['type'] == 'confirmation_required'
    assert r1['value'] == 41
    r2 = client.post(f'/session/{sid}/text', json={'text': 'no, 24', 'language': 'en'}).json()
    assert r2['type'] == 'confirmation_required'
    assert r2['fact'] == 'age'
    assert r2['value'] == 24

def test_greetings_and_typos_get_warm_reply_with_question():
    s = new_session()
    sid = s['session_id']
    for msg in ('helo', 'hello', 'hi', 'namaste', 'ok', 'thanks'):
        r = client.post(f'/session/{sid}/text', json={'text': msg, 'language': 'en'}).json()
        assert r['type'] in {'greeting_reply', 'smalltalk_reply'}
        assert 'could not catch' not in r['spoken_text'].lower()
    r_hi = client.post(f'/session/{sid}/text', json={'text': 'नमस्ते', 'language': 'hi'}).json()
    assert r_hi['type'] == 'greeting_reply'
    assert 'नमस्ते' in r_hi['spoken_text']

def test_household_member_questions_and_confirmations_use_relation():
    s = new_session()
    sid = s['session_id']
    m_en = client.post(f'/session/{sid}/member', json={'relation': 'father', 'language': 'en'}).json()
    assert 'father' in m_en['next_question'].lower()
    assert 'how old are you' not in m_en['next_question'].lower()

    c_en = client.post(f'/session/{sid}/text', json={'text': '65 years old', 'language': 'en'}).json()
    assert c_en['type'] == 'confirmation_required'
    assert 'father' in c_en['spoken_text'].lower()

    m_hi = client.post(f'/session/{sid}/member', json={'relation': 'brother', 'language': 'hi'}).json()
    assert 'भाई' in m_hi['next_question']
    c_hi = client.post(f'/session/{sid}/text', json={'text': '22 साल', 'language': 'hi'}).json()
    assert 'भाई' in c_hi['spoken_text']

def test_qr_export_and_import_restores_household_profiles():
    s1 = new_session()
    sid1 = s1['session_id']
    client.post(f'/session/{sid1}/fact', json={'fact': 'age', 'value': 28})
    client.post(f'/session/{sid1}/fact', json={'fact': 'is_unorganised_worker', 'value': True})
    client.post(f'/session/{sid1}/member', json={'relation': 'sister', 'prefill': {'is_student': True}})
    qr_text = client.get(f'/session/{sid1}/qr').json()['qr_text']

    s2 = new_session()
    sid2 = s2['session_id']
    imported = client.post(f'/session/{sid2}/import-qr', json={'qr_text': qr_text, 'language': 'en'}).json()
    assert imported['imported_members'] == 2
    assert len(imported['results']) == 2
    assert imported['results'][0]['confirmed_facts']['age'] == 28
    assert imported['results'][1]['relation'] == 'sister'
    assert imported['results'][1]['confirmed_facts']['is_student'] is True
