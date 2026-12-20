import json
from pathlib import Path
import pytest
from app.parsers import parse_category, parse_period, parse_spoken_number, parse_yes_no
from app.selector import next_fact, question_sequence

@pytest.mark.parametrize('text,value,period', [
    ('das hazaar',10000,'unknown'), ('chaudah hazaar',14000,'unknown'), ('pandrah hazaar',15000,'unknown'),
    ('dedh lakh',150000,'unknown'), ('dhai lakh',250000,'unknown'), ('saade teen hazaar',3500,'unknown'),
    ('do lakh bavan hazaar',252000,'unknown'), ('pachees saal',25,'yearly'), ('15k',15000,'unknown'),
    ('14,000 per month',14000,'monthly')
])
def test_starter_number_list(text, value, period):
    result = parse_spoken_number(text)
    assert result['value'] == value
    assert result['period'] == period

@pytest.mark.parametrize('text,expected', [('I am OBC','OBC'),('SC category','SC'),('st hoon','ST'),('General','GENERAL')])
def test_category_parser(text, expected):
    assert parse_category(text) == expected

@pytest.mark.parametrize('text,expected', [('haan bilkul',True),('yes',True),('nahi',False),('no',False)])
def test_yes_no_parser(text, expected):
    assert parse_yes_no(text) is expected

def test_period_parser_requires_clarity():
    assert parse_period('fourteen thousand monthly') == 'monthly'
    assert parse_period('dedh lakh yearly') == 'yearly'
    assert parse_period('fourteen thousand') == 'unknown'

def test_selector_picks_shared_fact_first():
    rules = [json.loads(path.read_text(encoding='utf-8')) for path in (Path(__file__).parents[1] / 'rules').glob('*.json')]
    assert next_fact(rules, {}, [], []) in {'age','is_unorganised_worker','is_epf_esic_member','is_income_tax_payer','is_nps_member'}

def test_selector_never_exceeds_eight_questions():
    rules = [json.loads(path.read_text(encoding='utf-8')) for path in (Path(__file__).parents[1] / 'rules').glob('*.json')]
    assert len(question_sequence(rules, {}, max_questions=8)) <= 8
