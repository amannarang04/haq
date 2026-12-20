import json
from pathlib import Path
from app.engine import compare, evaluate_scheme

def test_inclusive_limit_and_near_miss():
    scheme = {'scheme_id':'demo','conditions':[{'id':'income','fact':'monthly_income','op':'lte','value':250000,'mandatory':True,'near_miss_margin':5000}]}
    assert evaluate_scheme(scheme, {'monthly_income':250000})['status'] == 'eligible'
    assert evaluate_scheme(scheme, {'monthly_income':252000})['status'] == 'near_miss'
    assert evaluate_scheme(scheme, {'monthly_income':255000})['status'] == 'near_miss'
    assert evaluate_scheme(scheme, {'monthly_income':255001})['status'] == 'not_eligible'

def test_unknown_is_not_rejection():
    scheme = {'scheme_id':'demo','conditions':[{'id':'age','fact':'age','op':'between','value':[18,40],'mandatory':True}]}
    assert evaluate_scheme(scheme, {})['status'] == 'insufficient_information'

def test_multiple_failures_are_not_near_miss():
    scheme = {'scheme_id':'demo','conditions':[
        {'id':'age','fact':'age','op':'between','value':[18,40],'mandatory':True,'near_miss_margin':2},
        {'id':'income','fact':'monthly_income','op':'lte','value':15000,'mandatory':True,'near_miss_margin':5000},
    ]}
    assert evaluate_scheme(scheme, {'age':45,'monthly_income':16000})['status'] == 'not_eligible'

def test_operators():
    assert compare('OBC', 'in', ['SC','OBC']) == 'pass'
    assert compare(True, 'is_true', None) == 'pass'
    assert compare(None, 'eq', 'x') == 'unknown'

def test_pm_sym_has_explicit_exclusions():
    rule = json.loads((Path(__file__).parents[1] / 'rules' / 'pm_sym.json').read_text(encoding='utf-8'))
    ids = {condition['id'] for condition in rule['conditions']}
    assert {'no_epfo_esic', 'no_nps', 'not_income_tax_payer', 'unorganised_worker'} <= ids
