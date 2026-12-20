import json
import base64
from pathlib import Path
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from .engine import evaluate_scheme
from .session import store, Member
from .extractor import extract_facts
from .speech import speech_status, transcribe_bytes
from .actions import unlock_suggestions, build_roadmap
from .governance import validate_for_studio, append_review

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

@app.get('/speech/status')
def speech_health():
    return speech_status()

@app.post('/speech/transcribe')
async def speech_transcribe(request: Request):
    return transcribe_bytes(await request.body(), request.headers.get('x-language'))

class TTSRequest(BaseModel):
    text: str
    language: str = 'en'

@app.post('/tts')
def tts(request: TTSRequest):
    return {'ok': False, 'mode': 'browser_speech_fallback', 'text': request.text, 'language': request.language, 'message': 'Use local Piper when installed; browser speech is the labelled fallback.'}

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

class WhatIfRequest(BaseModel):
    fact: str
    value: object

class DocumentRequest(BaseModel):
    document_id: str
    have: bool = True

class StudioRequest(BaseModel):
    rule: dict

class ReviewRequest(BaseModel):
    rule_id: str
    session_id: str | None = None
    note: str

def _session_or_404(session_id: str):
    try:
        return store.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail='session not found') from exc

def _active_member(session, member_id=None):
    return session.members[member_id or session.active_member_id]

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
    extracted = extract_facts(request.text)
    critical = next((fact for fact in ('age', 'monthly_income', 'category') if fact in extracted), None)
    for fact, value in extracted.items():
        if fact.startswith('_'):
            continue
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

@app.post('/session/{session_id}/document')
def document_update(session_id: str, request: DocumentRequest):
    session = _session_or_404(session_id)
    member = _active_member(session)
    documents = set(member.confirmed.get('documents_have', []))
    if request.have: documents.add(request.document_id)
    else: documents.discard(request.document_id)
    member.confirmed['documents_have'] = sorted(documents)
    return {'documents_have': member.confirmed['documents_have'], 'results': _results_for_session(session)}

@app.get('/session/{session_id}/actions')
def session_actions(session_id: str):
    session = _session_or_404(session_id)
    member = _active_member(session)
    schemes = load_schemes()
    return {'unlock_suggestions': unlock_suggestions(schemes, member.confirmed), 'roadmap': build_roadmap(schemes)}

@app.post('/session/{session_id}/what-if')
def session_what_if(session_id: str, request: WhatIfRequest):
    session = _session_or_404(session_id)
    member = _active_member(session)
    profile = dict(member.confirmed)
    profile[request.fact] = request.value
    return {'hypothetical': {request.fact: request.value}, 'results': [evaluate_scheme(scheme, profile) for scheme in load_schemes()]}

@app.get('/session/{session_id}/qr')
def session_qr(session_id: str):
    session = _session_or_404(session_id)
    payload = {'version':1, 'session_id':session_id, 'members':[{'member_id':m.member_id, 'relation':m.relation, 'facts':{key:value for key,value in m.confirmed.items() if key in {'age','state','category','occupation','is_student'}}} for m in session.members.values()]}
    encoded = base64.urlsafe_b64encode(json.dumps(payload, separators=(',', ':')).encode()).decode()
    return {'payload':payload, 'qr_text':encoded, 'expires_in_seconds':1800}

@app.post('/session/{session_id}/reset')
def reset_session(session_id: str):
    _session_or_404(session_id)
    store.reset(session_id)
    return {'reset': True, 'session_id': session_id}

@app.post('/studio/validate')
def studio_validate(request: StudioRequest):
    return validate_for_studio(request.rule)

@app.post('/studio/export')
def studio_export(request: StudioRequest):
    validation = validate_for_studio(request.rule)
    return {'exported': validation['valid'], 'validation': validation, 'format': 'json'}

@app.post('/review')
def report_wrong_answer(request: ReviewRequest):
    append_review(ROOT, request.model_dump())
    return {'queued': True}

@app.get('/operator/metrics')
def operator_metrics():
    matched = {}
    for session in store.sessions.values():
        for member in session.members.values():
            for result in [evaluate_scheme(scheme, member.confirmed) for scheme in load_schemes()]:
                if result['status'] == 'eligible': matched[result['scheme_id']] = matched.get(result['scheme_id'], 0) + 1
    return {'sessions':len(store.sessions), 'matched_schemes':matched, 'privacy':'anonymous in-memory aggregate'}
