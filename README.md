# हक़ · Haq

**Verified, voice-first government benefits navigator for Bharat.**  
Built for **E-Cell × Wadhwani Foundation AI Hackathon — Problem Statement 5** (*Local-language AI for Bharat: helping workers and students claim what they are entitled to*).

> **The LLM talks. The rules engine decides.**  
> Eligibility is never guessed by a language model. A wrong "yes" wastes a day's wage; a wrong "no" costs someone a benefit.

---

## Why Haq Exists

Millions of unorganised workers and first-generation students in India qualify for welfare schemes they never claim — because eligibility rules are written in dense English, document checklists are unclear, and generic chatbots retrieve text and hallucinate convincing but wrong answers.

| Typical scheme chatbot | **Haq** |
| :--- | :--- |
| LLM reads text and guesses eligibility | **Deterministic Python rules engine** (three-valued logic: `pass` / `fail` / `unknown`) |
| Convincing answers with hidden mistakes | Every decision traceable to a **rule ID, official source URL, verified date, and review-by date** |
| Binary yes / no | **Four honest outcomes**: `eligible`, `near_miss` (with exact ₹/year gap), `not_eligible`, `insufficient_information` |
| One person at a time | **Household Sweep** — one conversation surfaces schemes across the family and inherits shared facts |
| Requires reading & typing | **Voice-first (Hindi & English)**, Devanagari speech parsing, large icon tap-to-answer chips, tap-to-hear speaker buttons |
| Cloud-only & collects PII | **Local-first, in-memory sessions** — zero Aadhaar, name, or phone number collected or stored |

---

## Key Features

### Voice & Conversation (Hindi + English + Hinglish)
- **Calm, stable voice state machine** (`idle → listening → processing → speaking`) with live interim transcripts and immediate **Stop / Pause** interruption handling.
- **Native Devanagari Hindi UI & Voice (`hi-IN`)** plus English (`en-IN`), with one-tap `EN ↔ हिं` switching mid-session without losing facts.
- **Deterministic number & speech parsers** covering English, Hinglish, and Devanagari digits/words (`"₹14,000 per month"`, `"1.5 lakh"`, `"2.5 लाख"`, `"चौदह हज़ार"`, `"डेढ़ लाख"`, `"२४ साल"`, `"पीएफ नहीं है"`, `"बैंक खाता है"`).
- **Mandatory read-back confirmation queue** — every critical fact (`age`, `monthly_income`, `annual_family_income`, `category`) is queued and confirmed before entering the rules engine.
- **Low-literacy multimodal controls**: large icon tap-to-answer chips synced to the next question, **Read aloud**, **Slower (`0.75×`)**, **Simpler wording**, and **Why ask this? (`क्यों?`)**.
- **Auto-healing sessions**: automatic `404` session recovery so backend reloads never break an active demo.

### Eligibility Intelligence & Action Plan
- **Adaptive Question Selector**: asks at most **8 questions**, always picking the unknown fact that resolves the most undecided schemes first.
- **Near-miss detection + What-If Preview**: shows the exact numeric gap (e.g., `₹1,000 over limit`) and lets users simulate changes without modifying confirmed facts.
- **Unlock Suggestions**: identifies which failed condition or missing document would unlock additional schemes.
- **Smart Bilingual Benefit Roadmap**: ordered prerequisite-aware steps (automatically skips `"Open a bank account"` when the user already has one) in English and Devanagari Hindi.
- **Interactive Document Checklist**: mark documents `Have` / `Missing` with plain guidance on where to obtain each missing document.
- **Grounded Follow-Up Q&A**: hand-written scheme FAQs with official source links; out-of-scope questions trigger an honest handoff to the nearest **Common Service Centre (CSC)**.
- **Clearly labelled Mock Status Preview** (`GET /mock-status/{scheme_id}`) demonstrating future status tracking without claiming live portal integration.

### Household Sweep & Handoff
- **Mention-to-Profile Flow**: say `"My sister is in college"` or `"मेरे पिता 65 साल के हैं"`, then say `"yes"` / `"हाँ"` (or tap the button). Haq creates a separate profile **without polluting the active worker's facts**, pre-fills mentioned attributes, and auto-inherits shared `annual_family_income`.
- **Share / CSC Handoff**: WhatsApp `wa.me` prefilled summary (EN/HI), anonymous **QR handoff** (coarse facts only — no name/Aadhaar/phone, expires in 30 min), printable one-page sheet (`@media print`), and downloadable `.ics` CSC reminder.

### Proof, Governance & Scale (E-Cell × Wadhwani Ready)
- **30/30 Frozen Persona Suite** (`GET /proof/personas` & `python persona_runner.py`).
- **Honest Haq vs. Plain Local LLM Benchmark** (`GET /proof/benchmark` & `python benchmark.py`) — reports plain LLM accuracy **only** when local Ollama is reachable; never fabricated.
- **Anonymous CSC Operator Insights** (`GET /operator/metrics`) — tracks matched schemes, near-misses, and top missing documents (the *eligible → enrolled* gap).
- **Rule Studio & Freshness Guard** (`POST /studio/validate`, `POST /studio/export`, downloadable JSON) — blocks stale rules past `review_by` from returning a firm `eligible` result.
- **Human Review Queue** (`POST /review`) — users can flag outdated or questionable rules locally.

---

## Covered Schemes (5 Total)

| Scheme | Key Eligibility Summary | Official Source | Status |
| :--- | :--- | :--- | :--- |
| **e-Shram registration** | Unorganised worker, age 16–59, not EPFO/ESIC member, not income tax payer | [eshram.gov.in/faqs](https://www.eshram.gov.in/faqs) | Checked `2026-12-20` (second-person review advised before production) |
| **PM-SYM pension** | Unorganised worker, entry age 18–40, monthly income ≤ ₹15,000, no EPFO/ESIC/NPS, not tax payer | [labour.gov.in](https://www.labour.gov.in/offerings/schemes-and-services/details/pm-sym-QTOzATMtQWa) | Checked `2026-12-20` (second-person review advised before production) |
| **Atal Pension Yojana (APY)** | Age 18–40, savings bank/post office account, not income tax payer (Oct 2022 rule) | [jansuraksha.gov.in](https://www.jansuraksha.gov.in/) | `verified: false` — awaiting second-person review |
| **PMSBY accident insurance** | Age 18–70, savings bank/post office account (₹20/yr for ₹2 lakh accidental cover) | [jansuraksha.gov.in](https://www.jansuraksha.gov.in/) | `verified: false` — awaiting second-person review |
| **PM-YASASVI post-matric scholarship** | OBC/EBC/DNT student in post-matric/college study, family annual income ≤ ₹2.5 lakh | [socialjustice.gov.in](https://socialjustice.gov.in/social-audit/public/schemesdoc/PM_Yasasvi_scheme.pdf) | `verified: false` — Karnataka state procedure pending review |

See [docs/sources.md](docs/sources.md) for source notes and [docs/kannada-gate.md](docs/kannada-gate.md) for why Kannada stays gated behind real-speaker testing.

---

## Architecture

```mermaid
flowchart LR
    U[User: Voice / Tap / Type] --> STT[Web Speech API / faster-whisper fallback]
    STT --> P[Deterministic Parsers & Fact Extractor]
    P -->|Critical facts| C[Read-Back Confirmation Queue]
    C -->|Confirmed only| S[(In-Memory Session & Household Store)]
    P -->|Non-critical facts| S
    S --> E[Three-Valued Rules Engine]
    R[JSON Rule Files + Freshness Guard] --> E
    E --> Q[Adaptive Question Selector]
    E --> A[Unlocks, Smart Roadmap & Document Checklist]
    Q --> T[EN / Devanagari HI Templates]
    A --> UI[React + Vite Website + TTS + QR + Print]
    T --> UI
```

---

## Quick Start

### Prerequisites
- Python **3.10+**
- Node.js **18+**
- Chrome or Edge recommended for live `en-IN` / `hi-IN` browser speech recognition (typed & tap fallback work everywhere).

### 1. Start the Backend API
```powershell
cd backend
pip install -r requirements.txt
python -m uvicorn app.api:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Start the Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open **http://127.0.0.1:5173/**.

---

## Verification & Proof

```powershell
cd backend
python -m pytest -q       # 114 passed (engine, parsers, Devanagari, confirmation queue, household sweep, API, governance)
python persona_runner.py  # 30 / 30 passed on frozen PM-SYM personas
python benchmark.py       # Haq vs. plain local LLM (reports baseline only when Ollama is running)

cd ../frontend
npm run build             # Clean Vite production build
```

---

## Key API Endpoints

| Endpoint | Method | Purpose |
| :--- | :---: | :--- |
| `/session` | `POST` | Start an in-memory session (`?language=en\|hi`) |
| `/session/{id}/text` | `POST` | Extract facts, handle `why`/`kyun`, confirmations, household yes/no, or FAQ |
| `/session/{id}/fact` | `POST` | Direct tap-to-answer fact update |
| `/session/{id}/confirm` | `POST` | Confirm or revise a pending critical fact |
| `/session/{id}/member` | `POST` | Add a household member with optional `prefill` & inherited household facts |
| `/session/{id}/member/select` | `POST` | Switch active household member |
| `/session/{id}/document` | `POST` | Toggle document `have` / `missing` |
| `/session/{id}/what-if` | `POST` | Run non-destructive What-If preview |
| `/session/{id}/summary` | `GET` | Localized multi-member summary + `whatsapp_url` |
| `/session/{id}/qr` | `GET` | Anonymous coarse-facts QR payload (30-min expiry) |
| `/session/{id}/reset` | `POST` | Wipe session from memory |
| `/faq` | `POST` | Grounded scheme FAQ with CSC fallback |
| `/mock-status/{scheme_id}` | `GET` | Clearly labelled mock application status preview |
| `/proof/personas` | `GET` | Run 30-persona verification log |
| `/proof/benchmark` | `GET` | Run Haq vs. local Ollama LLM comparison |
| `/studio/validate` & `/studio/export` | `POST` | Validate draft scheme rule JSON against fact registry |
| `/operator/metrics` | `GET` | Anonymous aggregate counts & missing-document gap |
| `/review` | `POST` | Log user-reported rule issues locally |

---

## Repository Structure

```text
haq/
├── backend/
│   ├── app/
│   │   ├── api.py          # FastAPI orchestration & REST endpoints
│   │   ├── engine.py       # Three-valued rules engine & near-miss gap calculator
│   │   ├── selector.py     # Adaptive question selector & "why?" explanations
│   │   ├── parsers.py      # English, Hinglish & Devanagari number/category/yes-no parsers
│   │   ├── extractor.py    # Clause-safe multi-fact & household mention extractor
│   │   ├── faq.py          # Grounded bilingual FAQ with honest CSC refusal
│   │   ├── actions.py      # Unlock engine & dependency-sorted bilingual roadmap
│   │   ├── governance.py   # Freshness guard, Rule Studio validation & review queue
│   │   ├── session.py      # In-memory multi-member session store
│   │   └── speech.py       # Optional local faster-whisper STT wrapper
│   ├── rules/              # 5 scheme JSON files (eshram, pm_sym, apy, pmsby, scholarship_demo)
│   ├── templates/          # Bilingual prompt & confirmation templates (en.json, hi.json)
│   ├── tests/              # 114 pytest unit, regression & persona tests
│   ├── facts.json          # Validated fact schema registry
│   ├── personas.json       # 30 hand-labelled PM-SYM evaluation personas
│   ├── persona_runner.py   # Automated 30/30 runner
│   └── benchmark.py        # Fair Haq vs. local Ollama baseline runner
├── frontend/
│   └── src/
│       ├── main.jsx        # Full-width public website + stable voice state machine
│       ├── data.js         # Scheme metadata, document tips, quick chips, demo scripts
│       ├── i18n.js         # Complete English & Devanagari Hindi UI dictionary
│       └── styles.css      # Responsive civic-tech design system + print stylesheet
└── docs/
    ├── sources.md          # Official scheme sources & verification notes
    ├── demo-checklist.md   # 3-minute stage walkthrough checklist
    ├── kannada-gate.md     # Quality gate notes for Kannada rollout
    └── pitch.md            # Pitch narrative notes
```

---

## Disclaimer & Roadmap

- **Guidance only:** Haq provides rule-based guidance, not an official government decision. Final eligibility is determined by the respective authority / portal.
- **Privacy:** Zero Aadhaar numbers, phone numbers, or names are requested or stored.
- **Next steps:** Second-person verification of APY/PMSBY/Karnataka scholarship rules, optional neural voice upgrades (`edge-tts` / Groq Whisper / Bhashini alongside offline fallbacks), Kannada audio quality gate, and live pilot with CSC / NGO partners.
