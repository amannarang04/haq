from fastapi.testclient import TestClient
from app.api import app, store

client = TestClient(app)

def new_session():
    response = client.post('/session')
    assert response.status_code == 200
    return response.json()['session_id']

def test_typed_session_confirmation_keeps_pending_separate():
    session_id = new_session()
    response = client.post(f'/session/{session_id}/text', json={'text':'I am 24 years old and do construction work'})
    body = response.json()
    assert body['type'] == 'confirmation_required'
    assert body['fact'] == 'age'
    assert body['pending_facts']['age'] == 24
    assert 'age' not in body['confirmed_facts']
    response = client.post(f'/session/{session_id}/confirm', json={'fact':'age','confirmed':True})
    assert response.json()['confirmed_facts']['age'] == 24
    assert response.json()['pending_facts'] == {}

def test_rejected_readback_clears_pending_fact():
    session_id = new_session()
    client.post(f'/session/{session_id}/text', json={'text':'my age is 41 years'})
    response = client.post(f'/session/{session_id}/confirm', json={'fact':'age','confirmed':False})
    assert response.json()['pending_facts'] == {}
    assert 'age' not in response.json()['confirmed_facts']

def test_parser_first_extracts_spoken_income():
    session_id = new_session()
    response = client.post(f'/session/{session_id}/text', json={'text':'meri mahine ki kamai chaudah hazaar hai'})
    assert response.json()['fact'] == 'monthly_income'
    assert response.json()['value'] == 14000

def test_member_results_and_summary_endpoints():
    session_id = new_session()
    member = client.post(f'/session/{session_id}/member', json={'relation':'sister'}).json()
    assert member['member_id'] == 'm2'
    assert client.get(f'/session/{session_id}/results').status_code == 200
    assert 'sister' in client.get(f'/session/{session_id}/summary').json()['text']

def test_reset_wipes_session():
    session_id = new_session()
    assert client.post(f'/session/{session_id}/reset').status_code == 200
    assert client.get(f'/session/{session_id}/results').status_code == 404
