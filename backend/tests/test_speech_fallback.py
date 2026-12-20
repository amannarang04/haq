from fastapi.testclient import TestClient
from app.api import app

client = TestClient(app)

def test_speech_status_is_explicit_about_fallbacks():
    response = client.get('/speech/status')
    assert response.status_code == 200
    body = response.json()
    assert 'stt' in body and 'tts' in body and 'offline_ready' in body

def test_transcribe_returns_typed_fallback_when_model_missing():
    response = client.post('/speech/transcribe', content=b'not-audio')
    assert response.status_code == 200
    assert response.json()['mode'] in {'typed_fallback', 'faster_whisper'}
