from datetime import date
from fastapi.testclient import TestClient
from app.api import app
from app.engine import evaluate_scheme
from app.governance import freshness

client = TestClient(app)

def test_stale_rule_blocks_firm_eligible_result():
    rule = {'scheme_id':'old','verified':True,'review_by':'2020-01-01','conditions':[]}
    assert freshness(rule, date(2026, 12, 20))['stale'] is True
    assert evaluate_scheme(rule, {}, date(2026, 12, 20))['status'] == 'insufficient_information'

def test_rule_studio_rejects_unknown_fact():
    response = client.post('/studio/validate', json={'rule':{'scheme_id':'new','verified':False,'source_url':'https://example.gov','conditions':[{'fact':'invented','op':'eq','value':True}]}})
    assert response.json()['valid'] is False

def test_operator_metrics_is_anonymous():
    assert client.get('/operator/metrics').json()['privacy'] == 'anonymous in-memory aggregate'
