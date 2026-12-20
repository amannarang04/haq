import json
from pathlib import Path
import pytest
from app.engine import compare, evaluate_scheme
from app.registry import validate_rule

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

@pytest.mark.parametrize('value,expected', [(17,'fail'), (18,'pass'), (40,'pass'), (41,'fail'), (250000,'pass'), (252000,'fail'), (255000,'fail'), (255001,'fail')])
def test_inclusive_age_and_income_boundaries(value, expected):
    if value < 100:
        assert compare(value, 'between', [18, 40]) == expected
    else:
        assert compare(value, 'lte', 250000) == expected

@pytest.mark.parametrize('value,expected_gap,expected_status', [(250000, 0, 'eligible'), (252000, 2000, 'near_miss'), (255000, 5000, 'near_miss'), (255001, 5001, 'not_eligible')])
def test_exact_near_miss_table(value, expected_gap, expected_status):
    scheme = {'scheme_id':'income','conditions':[{'id':'income','fact':'monthly_income','op':'lte','value':250000,'mandatory':True,'near_miss_margin':5000}]}
    result = evaluate_scheme(scheme, {'monthly_income':value})
    assert result['status'] == expected_status
    if expected_status != 'eligible':
        assert result['conditions'][0]['gap'] == expected_gap

@pytest.mark.parametrize('fact', ['age','monthly_income','annual_family_income','is_unorganised_worker','is_student','category','is_epf_esic_member','is_nps_member','is_income_tax_payer'])
def test_missing_fact_is_insufficient_information(fact):
    scheme = {'scheme_id':'fact','conditions':[{'id':'condition','fact':fact,'op':'eq','value':True,'mandatory':True}]}
    assert evaluate_scheme(scheme, {})['status'] == 'insufficient_information'

@pytest.mark.parametrize('age', list(range(0, 30)))
def test_age_evaluator_never_returns_unknown_for_present_integer(age):
    assert compare(age, 'between', [18, 40]) in {'pass', 'fail'}

def test_reason_object_contains_required_fields():
    scheme = {'scheme_id':'reason','conditions':[{'id':'income','fact':'monthly_income','op':'lte','value':15000,'mandatory':True,'near_miss_margin':5000,'explain_key':'income_limit'}]}
    reason = evaluate_scheme(scheme, {'monthly_income':16000})['conditions'][0]
    assert set(reason) == {'condition_id','outcome','fact_value','required','gap','explanation_key'}

def test_rule_validator_rejects_unknown_fact():
    rule = {'scheme_id':'bad','source_url':'https://example.gov','verified':False,'conditions':[{'fact':'made_up_fact','op':'eq','value':True}]}
    assert any('unknown fact' in error for error in validate_rule(rule))

def test_rule_validator_requires_review_metadata_for_verified_rule():
    rule = {'scheme_id':'bad','source_url':'https://example.gov','verified':True,'conditions':[]}
    errors = validate_rule(rule)
    assert 'last_verified is required for verified rules' in errors
    assert 'reviewer is required for verified rules' in errors
    assert 'review_by is required for verified rules' in errors

def test_all_current_rule_files_validate():
    rules_dir = Path(__file__).parents[1] / 'rules'
    for path in rules_dir.glob('*.json'):
        rule = json.loads(path.read_text(encoding='utf-8'))
        assert validate_rule(rule) == [], path.name
