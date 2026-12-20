import json
from pathlib import Path
from app.actions import build_roadmap, unlock_suggestions
from app.engine import evaluate_scheme

def rules():
    return [json.loads(path.read_text(encoding='utf-8')) for path in (Path(__file__).parents[1] / 'rules').glob('*.json')]

def test_document_status_is_have_or_missing():
    result = evaluate_scheme(rules()[0], {'age':24, 'is_unorganised_worker':True, 'is_epf_esic_member':False, 'is_income_tax_payer':False, 'documents_have':['aadhaar']})
    assert {'have','missing'} == {item['status'] for item in result['document_status']}

def test_unlock_engine_uses_rule_hints_only():
    scheme = {'scheme_id':'demo','name':{'en':'Demo'},'conditions':[{'id':'income','fact':'income','op':'lte','value':100,'mandatory':True,'unlock_hint':'income certificate','unlock_value':100}]}
    assert unlock_suggestions([scheme], {'income':120})[0]['hint'] == 'income certificate'

def test_roadmap_sorts_prerequisites():
    result = build_roadmap([{'scheme_id':'demo','roadmap_steps':[{'id':'apply','title':'Apply','depends_on':['register']},{'id':'register','title':'Register','depends_on':[]}]}])
    assert [step['id'] for step in result] == ['register','apply']
