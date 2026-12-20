import json
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from .engine import evaluate_scheme

ROOT = Path(__file__).resolve().parents[1]
app = FastAPI(title='Haq local-first API', version='0.1.0')
app.add_middleware(CORSMiddleware, allow_origins=['http://127.0.0.1:5173', 'http://localhost:5173'], allow_methods=['*'], allow_headers=['*'])

class EvaluationRequest(BaseModel):
    profile: dict = Field(default_factory=dict)

def load_schemes():
    return [json.loads(path.read_text(encoding='utf-8')) for path in (ROOT / 'rules').glob('*.json')]

@app.get('/health')
def health():
    return {'status': 'ok', 'mode': 'local-first'}

@app.get('/schemes')
def schemes():
    return [{'scheme_id': s['scheme_id'], 'name': s['name'], 'source_url': s['source_url'], 'last_verified': s['last_verified']} for s in load_schemes()]

@app.post('/evaluate')
def evaluate(request: EvaluationRequest):
    return {'results': [evaluate_scheme(s, request.profile) for s in load_schemes()]}
