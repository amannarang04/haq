# Haq Pilot Roadmap (Phases 0–9)

Tracking the transition from hackathon build to pilot-ready public utility.

## Phase 0 — Make it real *(foundation)*
- [x] HTTPS deploy config (`render.yaml`, `frontend/vercel.json`, `ALLOWED_ORIGINS` CORS)
- [x] GitHub Actions CI (`.github/workflows/ci.yml`: `pytest`, `30/30` persona gate, frontend build)
- [x] Docker & `docker-compose.yml` for one-command local run
- [x] Renamed `scholarship_demo.json` → `pm_yasasvi.json` (kept `"verified": false` honestly)
- [x] Optional short-lived SQLite session persistence (`HAQ_SESSION_DB` + TTL pruning; in-memory by default)
- [x] Plain-language EN/HI privacy note ([privacy.md](privacy.md)) & rule review template ([rule-review-template.md](rule-review-template.md))
- [ ] Live HTTPS URLs verified on desktop & Android Chrome

## Phase 1 — Voice that works for real people
- [ ] Server-side STT (Bhashini / Sarvam / Whisper) alongside fast browser path
- [ ] Neural Indic TTS (`edge-tts` / Bhashini / Sarvam) + cached prompt audio
- [ ] STT confidence score wired to read-back confirmation queue
- [ ] Noise & endpointing tuning + cut-off sentence handling
- [ ] Fully eyes-free voice commands (`"फिर से बोलो"`, `"धीरे बोलो"`, `"अगला"`)
- [ ] 3+ real phone test matrix (cheap Android, mid Android, iPhone × quiet/noisy/speaker)

## Phase 2 — Languages (Human-Approved)
- [ ] Kannada UI, prompt templates, number parser (`ಹತ್ತು ಸಾವಿರ`), STT/TTS & reviewed glossary
- [ ] Native-speaker gate (~20 utterances/speaker, measured WER & parser accuracy)
- [ ] Tamil, Telugu, Marathi expansion after Kannada clears the gate

## Phase 3 — Coverage (15–25 verified schemes)
- [ ] Workers: PM-JAY, BOCW (state module), PM Vishwakarma, PM SVANidhi, NFSA/ration card, maternity benefits
- [ ] Students: NSP SC/ST/Minority/OBC variants, PM-YASASVI state procedure, Vidyasiri/state fee reimbursement
- [ ] State-as-data-module layout (start with Karnataka + 1–2 states)
- [ ] Second-person verification workflow & scheme conflict modeling
- [ ] Official-page change detector opening review tickets (human approves every edit)

## Phase 4 — Safe Grounded Follow-Up Q&A
- [ ] RAG over verified official PDFs/FAQs with inline passage citations
- [ ] Hard routing guardrails (eligibility always → rules engine)
- [ ] Claim-verification pass refusing unsupported answers
- [ ] Optional LLM-assisted messy-speech fact extraction validated by deterministic parsers + read-back
- [ ] 200+ question multilingual eval set reporting correct / refused / hallucinated rates

## Phase 5 — Channels
- [ ] WhatsApp voice-note bot (highest-impact channel)
- [ ] Missed-call / IVR callback flow for feature phones
- [ ] CSC/NGO operator login + assisted session dashboard
- [ ] Offline-installable PWA with cached prompt audio & sync queue

## Phase 6 — Beyond Eligibility ("Claim")
- [ ] Visual/voice application walkthroughs per scheme
- [ ] Document readiness tracker with cost & location
- [ ] Consent-based anonymous reminders (deadlines/renewals)
- [ ] Verified official status links & helpline numbers
- [ ] Anonymous "Applied / Received" feedback loop

## Phase 7 — Evidence
- [ ] Independently labelled personas for every scheme + adversarial boundaries
- [ ] Per-language parser & voice accuracy report
- [ ] 20–30 real outsider usability sessions (workers, drivers, students)
- [ ] Fair Haq vs. plain LLM vs. RAG benchmark with published honest numbers
- [ ] 1-week pilot with a CSC/NGO + letter of intent

## Phase 8 — Safety, Privacy & Open-Source Governance
- [ ] Threat model (prompt injection, abuse, rule extraction)
- [ ] Full DPDP-aligned privacy review covering cloud STT audio
- [ ] Screen-reader, high-contrast & low-vision testing
- [ ] Open-source license, `CONTRIBUTING.md`, community rule-PR workflow

## Phase 9 — Pitch & Story
- [ ] 2–3 minute backup demo video
- [ ] Slide deck with real benchmark, phone test & outsider quotes
- [ ] One-page CSC leave-behind sheet
