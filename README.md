# Haq

Haq is a local-first, voice-ready benefits navigator for workers and students. It uses deterministic, reviewable rules for eligibility and reserves the language model for fact extraction only.

## First vertical slice

- Premium React/Vite experience with demo mode, typed fallback, household sweep, result cards, roadmap, source traceability and share summary.
- Python rules engine with three-valued logic, four outcomes, near-miss thresholds and per-condition explanations.
- Initial verified demo rules for e-Shram registration and PM-SYM, based on official Ministry pages. Scholarship is represented as a pending rule until the Karnataka scope is reviewed.

## Run

Start the local API in one terminal:

```powershell
cd backend
python -m uvicorn app.api:app --host 127.0.0.1 --port 8000
```

Start the frontend in another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Backend tests:

```powershell
cd backend
python -m pytest
```

This is guidance, not an official government decision. Scheme rules must be reviewed again before a production deployment.

## Current proof

- `python -m pytest` runs the deterministic engine, session, parser, action, freshness, fallback and persona tests.
- `python persona_runner.py` runs the frozen 30-persona PM-SYM suite.
- `python benchmark.py` reports Haq's score and reports the plain local LLM baseline only when Ollama is reachable.
- Hindi and English are the committed conversation languages. Kannada remains behind the real-recording quality gate.
