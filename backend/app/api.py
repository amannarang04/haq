import json
from pathlib import Path
import re
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from .engine import evaluate_scheme
from .session import store, Member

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

class TextRequest(BaseModel):
    text: str
    member_id: str | None = None

class ConfirmRequest(BaseModel):
    fact: str
    confirmed: bool
    member_id: str | None = None

class MemberRequest(BaseModel):
    relation: str

def _session_or_404(session_id: str):
    try:
        return store.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail='session not found') from exc

def _active_member(session, member_id=None):
    return session.members[member_id or session.active_member_id]

def _extract_text(text: str) -> dict:
    lowered = text.lower()
    facts = {}
    age = re.search(r'(\d{1,3})\s*(?:saal|years?|yr)', lowered)
    if age:
        facts['age'] = int(age.group(1))
    income = re.search(r'(?:₹|rs\.?\s*)?(\d[\d,]*)\s*(?:per month|monthly|mahine|month)', lowered)
    if income:
        facts['monthly_income'] = int(income.group(1).replace(',', ''))
    if any(word in lowered for word in ('construction', 'gig worker', 'unorganised', 'unorganized')):
        facts['is_unorganised_worker'] = True
    if any(word in lowered for word in ('obc', 'other backward')):
        facts['category'] = 'OBC'
    if any(word in lowered for word in ('income tax payer', 'tax payer')):
        facts['is_income_tax_payer'] = True
    return facts

def _confirmation_text(fact: str, value) -> str:
    labels = {'age': f'You said your age is {value} years.', 'monthly_income': f'You said your monthly income is ₹{value:,}.', 'category': f'You said your category is {value}.'}
    return labels.get(fact, f'You said {fact} is {value}.') + ' Is that correct?'

def _results_for_session(session):
    return [{'member_id': member.member_id, 'relation': member.relation, 'results': [evaluate_scheme(scheme, member.confirmed) for scheme in load_schemes()]} for member in session.members.values()]

@app.post('/session')
def start_session():
    session = store.create()
    return {'session_id': session.session_id, 'member_id': session.active_member_id, 'confirmed_facts': {}, 'pending_facts': {}, 'next_question': 'What kind of work do you do?'}

@app.post('/session/{session_id}/text')
def session_text(session_id: str, request: TextRequest):
    session = _session_or_404(session_id)
    member = _active_member(session, request.member_id)
    extracted = _extract_text(request.text)
    critical = next((fact for fact in ('age', 'monthly_income', 'category') if fact in extracted), None)
    for fact, value in extracted.items():
        if fact == critical:
            member.pending[fact] = value
        else:
            member.confirmed[fact] = value
    if critical:
        return {'type':'confirmation_required', 'fact':critical, 'value':extracted[critical], 'spoken_text':_confirmation_text(critical, extracted[critical]), 'confirmed_facts':member.confirmed, 'pending_facts':member.pending}
    return {'type':'turn_complete', 'confirmed_facts':member.confirmed, 'pending_facts':member.pending, 'results':_results_for_session(session)}

@app.post('/session/{session_id}/confirm')
def confirm_fact(session_id: str, request: ConfirmRequest):
    session = _session_or_404(session_id)
    member = _active_member(session, request.member_id)
    if request.fact not in member.pending:
        raise HTTPException(status_code=400, detail='no pending fact')
    value = member.pending.pop(request.fact)
    if request.confirmed:
        member.confirmed[request.fact] = value
    else:
        member.declined.append(request.fact)
    return {'type':'turn_complete', 'confirmed_facts':member.confirmed, 'pending_facts':member.pending, 'results':_results_for_session(session)}

@app.get('/session/{session_id}/results')
def session_results(session_id: str):
    session = _session_or_404(session_id)
    return {'session_id': session_id, 'members': _results_for_session(session)}

@app.post('/session/{session_id}/member')
def add_member(session_id: str, request: MemberRequest):
    session = _session_or_404(session_id)
    member_id = f'm{len(session.members) + 1}'
    session.members[member_id] = Member(member_id, request.relation)
    session.active_member_id = member_id
    return {'member_id': member_id, 'relation': request.relation, 'confirmed_facts': {}, 'pending_facts': {}}

@app.get('/session/{session_id}/summary')
def session_summary(session_id: str):
    session = _session_or_404(session_id)
    return {'session_id': session_id, 'text': 'Haq guidance summary\n' + '\n'.join(f'{m.relation}: {len([r for r in item["results"] if r["status"] == "eligible"])} eligible result(s)' for item in _results_for_session(session) for m in [session.members[item['member_id']]])}

@app.post('/session/{session_id}/reset')
def reset_session(session_id: str):
    _session_or_404(session_id)
    store.reset(session_id)
    return {'reset': True, 'session_id': session_id}
