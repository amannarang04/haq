<div align="center">

<img src="docs/screenshots/banner.jpg" alt="हक़ · Haq — The LLM talks. The rules decide." width="100%" />

<br />

# हक़ · Haq

**Verified, voice-first government benefits navigator for Bharat.**  
Built for **E-Cell × Wadhwani Foundation AI Hackathon — Problem Statement 5**  
*(Local-language AI for Bharat: helping workers and students claim what they are entitled to)*

<p>
  <img src="https://img.shields.io/badge/Tests-114%20passed-0b7a6e?style=flat-square&logo=pytest&logoColor=white" alt="114 tests passed" />
  <img src="https://img.shields.io/badge/Persona%20Suite-30%2F30-0b7a6e?style=flat-square&logo=checkmarx&logoColor=white" alt="30/30 personas" />
  <img src="https://img.shields.io/badge/Schemes-5%20official-0c2b35?style=flat-square" alt="5 official schemes" />
  <img src="https://img.shields.io/badge/Languages-EN%20%7C%20%E0%A4%B9%E0%A4%BF%E0%A4%82%E0%A4%A6%E0%A5%80-c06a0b?style=flat-square" alt="English and Hindi" />
  <img src="https://img.shields.io/badge/Privacy-Zero%20PII%20stored-0b7a6e?style=flat-square&logo=letsencrypt&logoColor=white" alt="Zero PII" />
  <img src="https://img.shields.io/badge/Stack-FastAPI%20%2B%20React%20%2B%20Vite-143f4a?style=flat-square" alt="Stack" />
</p>

<p>
  <a href="#-live-screenshots"><b>Screenshots</b></a> •
  <a href="#-why-haq"><b>Why Haq</b></a> •
  <a href="#-covered-schemes"><b>5 Schemes</b></a> •
  <a href="#-architecture"><b>Architecture</b></a> •
  <a href="#-quick-start"><b>Quick Start</b></a> •
  <a href="#-proof--tests"><b>Proof</b></a>
</p>

</div>

---

## 📸 Live Screenshots

### Public Website & Voice-First Eligibility Check
| Home & Trust Guarantees | Hinglish Extraction + Read-Back Confirmation |
| :---: | :---: |
| <img src="docs/screenshots/01-home-hero.png" alt="Haq website hero and live eligibility pulse" width="100%" /> | <img src="docs/screenshots/02-voice-assistant-en.png" alt="Hinglish multi-fact extraction and read-back confirmation" width="100%" /> |
| *Clean public civic-tech homepage, 3 trust pillars & live 5-scheme pulse.* | *Parses age, income, bank & PF/tax exclusions from one utterance and queues critical facts for confirmation.* |

### Bilingual Results — English & Native Devanagari Hindi (`EN ↔ हिं`)
| English — Benefits, Checklist & Roadmap | हिंदी — 100% Devanagari UI & `hi-IN` Voice |
| :---: | :---: |
| <img src="docs/screenshots/04-benefits-results.png" alt="English benefits results, checklist and roadmap" width="100%" /> | <img src="docs/screenshots/03-hindi-ui.png" alt="Full Devanagari Hindi interface" width="100%" /> |
| *4 matched schemes with plain-language conditions, document tips, 3-step roadmap & FAQ.* | *Every label, badge, roadmap step, document tip & TTS prompt switches cleanly to Devanagari Hindi.* |

### Household Sweep & Anonymous CSC Handoff
| Whole-Household Sweep | WhatsApp, Print & Anonymous QR Handoff |
| :---: | :---: |
| <img src="docs/screenshots/05-household-sweep.png" alt="Household sweep across Self and Sister" width="100%" /> | <img src="docs/screenshots/07-share-qr.png" alt="Anonymous QR handoff, WhatsApp share and printable sheet" width="100%" /> |
| *One conversation checks workers, students & parents — shared family facts inherit automatically.* | *Zero Aadhaar, name, or phone stored. Coarse-facts QR expires in 30 minutes + `.ics` CSC reminder.* |

### Proof, Honest Benchmarking & Scale (E-Cell × Wadhwani Ready)
<p align="center">
  <img src="docs/screenshots/06-proof-scale.png" alt="Proof and Scale dashboard showing 30/30 personas, eligible vs enrolled gap, benchmark and Rule Studio" width="96%" />
</p>
<p align="center"><em>Live 30/30 persona verification · Honest Haq vs. Ollama LLM benchmark · Anonymous eligible → enrolled missing-doc gap · Rule Studio & freshness guard.</em></p>

---

## 🎯 Why Haq

> **A wrong "yes" wastes a day's wage. A wrong "no" costs someone a benefit.**

| Typical scheme chatbot | **हक़ · Haq** |
| :--- | :--- |
| LLM reads text and guesses eligibility | **Deterministic Python rules engine** (`pass` / `fail` / `unknown`) |
| Convincing hallucinations | Every result links to a **rule ID, official URL, verified date & review-by date** |
| Binary yes / no | **4 outcomes**: `eligible`, `near_miss` *(exact ₹/yr gap)*, `not_eligible`, `insufficient_information` |
| One person per session | **Household Sweep** — say *"my sister is in college"* → *"yes"* and auto-prefill her profile |
| Requires reading & typing | **Voice-first (EN/HI)**, Devanagari parsing, icon tap-to-answer chips, **tap-to-hear** everywhere |
| Cloud-only & collects PII | **Local-first, in-memory** — zero Aadhaar, name, or phone number requested or stored |

---

## 📋 Covered Schemes

| Icon | Scheme | Key Eligibility Criteria | Benefit Highlight | Official Source | Review Status |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 🛠️ | **e-Shram registration** | Unorganised worker, age **16–59**, no EPFO/ESIC, non-taxpayer | Free national registration | [eshram.gov.in](https://www.eshram.gov.in/faqs) | Checked `2026-12-20` *(2nd review advised)* |
| 🌱 | **PM-SYM pension** | Unorganised worker, entry age **18–40**, income **≤ ₹15,000/mo**, no EPFO/ESIC/NPS, non-taxpayer | **₹3,000 / mo** pension after 60 | [labour.gov.in](https://www.labour.gov.in/offerings/schemes-and-services/details/pm-sym-QTOzATMtQWa) | Checked `2026-12-20` *(2nd review advised)* |
| 🏦 | **Atal Pension Yojana (APY)** | Age **18–40**, savings bank / post office account, non-taxpayer *(Oct 2022 rule)* | **₹1k–₹5k / mo** guaranteed pension | [jansuraksha.gov.in](https://www.jansuraksha.gov.in/) | `verified: false` *(awaiting 2nd review)* |
| 🛡️ | **PMSBY accident insurance** | Age **18–70**, savings bank / post office account | **₹2 lakh cover** for ₹20 / yr | [jansuraksha.gov.in](https://www.jansuraksha.gov.in/) | `verified: false` *(awaiting 2nd review)* |
| 🎓 | **PM-YASASVI scholarship** | OBC/EBC/DNT post-matric student, family income **≤ ₹2.5 lakh/yr** | Post-matric scholarship aid | [socialjustice.gov.in](https://socialjustice.gov.in/social-audit/public/schemesdoc/PM_Yasasvi_scheme.pdf) | `verified: false` *(Karnataka procedure pending)* |

> Source notes: [docs/sources.md](docs/sources.md) • Kannada audio gate: [docs/kannada-gate.md](docs/kannada-gate.md)

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U["User<br/>Voice / Tap / Type"] --> STT["Web Speech API<br/>(en-IN / hi-IN)<br/>+ faster-whisper fallback"]
    STT --> P["Deterministic Parsers<br/>& Clause-Safe Extractor<br/>(EN · Hinglish · देवनागरी)"]
    P -->|Critical facts| C["Read-Back<br/>Confirmation Queue"]
    C -->|Confirmed only| S[("In-Memory Session<br/>& Household Store")]
    P -->|Non-critical facts| S
    S --> E["Three-Valued<br/>Rules Engine"]
    R["5 JSON Rule Files<br/>+ Freshness Guard"] --> E
    E --> Q["Adaptive Question<br/>Selector (≤ 8 Qs)"]
    E --> A["Near-Miss, Unlocks,<br/>Smart Roadmap & Checklist"]
    Q --> T["EN / Devanagari HI<br/>Templates"]
    A --> UI["React + Vite Website<br/>TTS · QR · WhatsApp · Print"]
    T --> UI
```

### Calm Voice State Machine
```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> listening : Tap Mic
    listening --> processing : End of speech / Done
    listening --> idle : Error / Cancel
    processing --> speaking : Reply ready (Auto-speak ON)
    processing --> idle : Reply ready (Auto-speak OFF)
    speaking --> idle : Finished / Stop / Interruption
```

---

## ⚡ Quick Start

### Prerequisites
- **Python 3.10+** & **Node.js 18+**
- **Chrome or Edge** recommended for live `en-IN` / `hi-IN` speech recognition *(typed & icon-chip fallback works everywhere)*

### 1. Run Backend API
```powershell
cd backend
pip install -r requirements.txt
python -m uvicorn app.api:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Run Frontend Website
```powershell
cd frontend
npm install
npm run dev
```

Open **http://127.0.0.1:5173/** 🚀

---

## 🧪 Proof & Tests

```powershell
cd backend
python -m pytest -q        # 114 passed — engine, Devanagari, currency/lakh parsing, confirmation queue, household yes/no, FAQ, governance
python persona_runner.py   # 30 / 30 passed — frozen PM-SYM evaluation suite
python benchmark.py        # Honest Haq vs. plain local Ollama LLM (reports baseline ONLY when Ollama is reachable)

cd ../frontend
npm run build              # Clean Vite production bundle
```

| Check | Result |
| :--- | :---: |
| Backend unit, parser & API regression tests | **114 / 114 passed** |
| Frozen hand-labelled PM-SYM personas | **30 / 30 passed** |
| Frontend Vite production build | **Clean (`1.68s`)** |
| `₹14,000` / `1.5 lakh` / `2.5 लाख` / `२४ साल` extraction | **Verified** |
| Spoken `"yes"` / `"हाँ"` confirmation & household sweep | **Verified** |
| Zero Aadhaar / name / phone stored | **Enforced** |

---

<details>
<summary><b>📡 API Endpoints (click to expand)</b></summary>

<br />

| Endpoint | Method | Purpose |
| :--- | :---: | :--- |
| `/session` | `POST` | Start an in-memory session (`?language=en\|hi`) |
| `/session/{id}/text` | `POST` | Extract facts, handle `why`/`क्यों`, confirmations, household yes/no, or FAQ |
| `/session/{id}/fact` | `POST` | Direct icon-chip fact update |
| `/session/{id}/confirm` | `POST` | Confirm or revise a queued critical fact |
| `/session/{id}/member` | `POST` | Add household member with `prefill` & inherited shared facts |
| `/session/{id}/member/select` | `POST` | Switch active household member |
| `/session/{id}/document` | `POST` | Toggle document `have` / `missing` |
| `/session/{id}/what-if` | `POST` | Non-destructive What-If simulation |
| `/session/{id}/summary` | `GET` | Localized multi-member summary + `whatsapp_url` |
| `/session/{id}/qr` | `GET` | Anonymous coarse-facts QR payload (30-min expiry) |
| `/session/{id}/reset` | `POST` | Wipe session from memory |
| `/faq` | `POST` | Grounded scheme FAQ with honest CSC refusal |
| `/mock-status/{scheme_id}` | `GET` | Clearly labelled mock application status preview |
| `/proof/personas` | `GET` | Live 30-persona verification log |
| `/proof/benchmark` | `GET` | Fair Haq vs. local Ollama comparison |
| `/studio/validate` & `/studio/export` | `POST` | Validate draft rule JSON against fact registry |
| `/operator/metrics` | `GET` | Anonymous eligible vs. missing-document aggregate gap |
| `/review` | `POST` | Flag questionable rules for human review |

</details>

<details>
<summary><b>🎬 3-Minute Demo Script (click to expand)</b></summary>

<br />

1. Click **Worker (All 4 schemes)** synthetic demo chip on the home page (Hinglish: *"24 saal, chaudah hazaar, bank account hai, no EPF/NPS/tax"*).
2. Confirm **`24 years`** and **`₹14,000`** using read-back buttons or by saying **`"yes"` / `"हाँ"`**.
3. Open **My Benefits** → see **4 Eligible schemes** (e-Shram, PM-SYM, APY, PMSBY), tap the speaker icon, and click **Read summary**.
4. Switch **`EN → हिं`** to show **100% Devanagari Hindi** UI, roadmap, document tips & `hi-IN` voice.
5. Say **`"My sister is in college"`** → reply **`"yes"`** → **Household Sweep** creates her profile automatically without polluting the worker's facts.
6. Click **Share / QR** → show WhatsApp link, printable one-page CSC sheet, anonymous QR & `.ics` reminder.
7. Open **Proof & Scale** → show **30/30 Personas**, **Eligible → Enrolled** missing-doc gap & **Rule Studio** validation.

</details>

<details>
<summary><b>🗂️ Repository Structure (click to expand)</b></summary>

<br />

```text
haq/
├── backend/
│   ├── app/
│   │   ├── api.py          # FastAPI orchestration & REST endpoints
│   │   ├── engine.py       # Three-valued rules engine & near-miss gap calculator
│   │   ├── selector.py     # Adaptive question selector & "why?" explanations
│   │   ├── parsers.py      # EN, Hinglish & Devanagari number/category/yes-no parsers
│   │   ├── extractor.py    # Clause-safe multi-fact & household mention extractor
│   │   ├── faq.py          # Grounded bilingual FAQ with honest CSC refusal
│   │   ├── actions.py      # Unlock engine & dependency-sorted bilingual roadmap
│   │   ├── governance.py   # Freshness guard, Rule Studio validation & review queue
│   │   ├── session.py      # In-memory multi-member session store
│   │   └── speech.py       # Optional local faster-whisper STT wrapper
│   ├── rules/              # 5 scheme JSON files (eshram, pm_sym, apy, pmsby, pm_yasasvi)
│   ├── templates/          # EN & Devanagari HI prompt/confirmation templates
│   ├── tests/              # 114 pytest unit, regression & persona tests
│   ├── facts.json          # Validated fact schema registry
│   ├── personas.json       # 30 hand-labelled PM-SYM evaluation personas
│   ├── persona_runner.py   # Automated 30/30 runner
│   └── benchmark.py        # Fair Haq vs. local Ollama baseline runner
├── frontend/
│   └── src/
│       ├── main.jsx        # Full-width website + calm voice state machine
│       ├── data.js         # Scheme metadata, doc tips, quick chips, demo scripts
│       ├── i18n.js         # Full English & Devanagari Hindi dictionary
│       └── styles.css      # Responsive civic-tech design system + print stylesheet
└── docs/
    ├── screenshots/        # Banner & 7 live app screenshots
    ├── roadmap-pilot.md    # Full Phase 0–9 pilot checklist
    ├── privacy.md          # Plain-language EN/HI privacy note
    ├── rule-review-template.md # Second-person rule audit template
    ├── sources.md          # Official scheme sources & verification notes
    ├── demo-checklist.md   # 3-minute stage walkthrough checklist
    ├── kannada-gate.md     # Quality gate notes for Kannada rollout
    └── pitch.md            # Pitch narrative notes
```

</details>

---

## ⚠️ Disclaimer & Next Steps

- **Guidance only:** Haq provides rule-based guidance, not an official government decision. Always confirm final eligibility on the official portal or at a CSC.
- **Privacy by design:** Zero Aadhaar numbers, names, or phone numbers are requested or stored.
- **Next steps:** Complete second-person review of APY, PMSBY, and Karnataka scholarship procedure; optionally add free neural voice providers (`edge-tts` / Groq Whisper / Bhashini alongside offline fallbacks); run the Kannada real-speaker quality gate; pilot with CSC & NGO partners.


## 📄 License

Haq is released under the [MIT License](LICENSE). You are free to use, modify, and distribute the code with attribution and the license notice preserved.
