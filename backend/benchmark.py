import json
import os
import urllib.error
import urllib.request
from pathlib import Path
from app.engine import evaluate_scheme

ROOT = Path(__file__).resolve().parent

def load_data():
    personas = json.loads((ROOT / 'personas.json').read_text(encoding='utf-8'))
    scheme = json.loads((ROOT / 'rules' / 'pm_sym.json').read_text(encoding='utf-8'))
    return personas, scheme

def haq_score(personas, scheme):
    rows = []
    for persona in personas:
        actual = evaluate_scheme(scheme, persona['profile'])['status']
        expected = persona['expected']['pm-sym']
        rows.append({'id':persona['id'], 'expected':expected, 'actual':actual, 'correct':actual == expected, 'unsupported_claim':False})
    return rows

def plain_llm_score(personas, scheme, model=None):
    model = model or os.getenv('OLLAMA_MODEL', 'qwen2.5:3b')
    prompt = 'You are a baseline chatbot. Return only JSON with status eligible, not_eligible, near_miss, or insufficient_information. Do not invent rules. Scheme rules: ' + json.dumps(scheme)
    rows = []
    for persona in personas:
        body = json.dumps({'model':model,'prompt':prompt + '\nPersona: ' + json.dumps(persona['profile']), 'stream':False, 'format':'json'}).encode()
        request = urllib.request.Request('http://127.0.0.1:11434/api/generate', data=body, headers={'Content-Type':'application/json'})
        try:
            with urllib.request.urlopen(request, timeout=15) as response:
                generated = json.loads(json.loads(response.read().decode()).get('response', '{}'))
            actual = generated.get('status', 'unparseable')
            rows.append({'id':persona['id'], 'expected':persona['expected']['pm-sym'], 'actual':actual, 'correct':actual == persona['expected']['pm-sym'], 'unsupported_claim':actual == 'unparseable'})
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, KeyError):
            return {'available':False, 'model':model, 'reason':'Ollama baseline unavailable; no baseline score reported.'}
    return {'available':True, 'model':model, 'rows':rows, 'correct':sum(row['correct'] for row in rows), 'total':len(rows)}

def run():
    personas, scheme = load_data()
    haq = haq_score(personas, scheme)
    baseline = plain_llm_score(personas, scheme)
    return {'protocol':'same personas and same PM-SYM rule text; baseline score is reported only when Ollama is reachable', 'haq':{'correct':sum(row['correct'] for row in haq),'total':len(haq),'rows':haq}, 'plain_llm':baseline}

if __name__ == '__main__':
    print(json.dumps(run(), indent=2))
