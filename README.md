# Haq

Haq is a local-first, voice-ready benefits navigator for workers and students. It uses deterministic, reviewable rules for eligibility and reserves the language model for fact extraction only.

## First vertical slice

- Premium React/Vite experience with demo mode, typed fallback, household sweep, result cards, roadmap, source traceability and share summary.
- Python rules engine with three-valued logic, four outcomes, near-miss thresholds and per-condition explanations.
- Initial verified demo rules for e-Shram registration and PM-SYM, based on official Ministry pages. Scholarship is represented as a pending rule until the Karnataka scope is reviewed.

## Run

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
