# Rule Verification & Audit Template

Copy this template for **every** scheme added or updated before setting `"verified": true`.

## Scheme Metadata
- **Scheme ID:** `<e.g. apy>`
- **Official name (EN / HI):** `<English> / <हिन्दी>`
- **State scope:** `<all | Karnataka | ...>`
- **Official source URL:** `<https://...>`
- **Portal / application URL:** `<https://...>`
- **Verified date:** `<YYYY-MM-DD>`
- **Review-by date (max 90 days):** `<YYYY-MM-DD>`
- **Primary reviewer:** `<Name>`
- **Second reviewer (required for `verified: true`):** `<Name>`

## Condition-by-Condition Clause Audit
| Condition ID | Fact key | Operator & value | Exact quoted clause from official source | Near-miss margin | Notes / edge cases |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `age_range` | `age` | `between [18, 40]` | `"...exact sentence copied from official page..."` | `2 years` | Inclusive boundaries checked |

## Exclusions & Scheme Conflicts
- Mutually exclusive schemes (cannot be claimed together): `<none | scheme_id list>`
- Known disqualifiers (e.g., income tax payer, EPFO/ESIC/NPS): `<list>`

## Documents & Where to Obtain
| Document ID | Where to obtain | Official cost (if stated) | Source URL |
| :--- | :--- | :--- | :--- |
| `aadhaar` | UIDAI Seva Kendra / CSC | `<free / fee>` | `<url>` |

## Real Status Check & Helpline
- Official status portal: `<url>`
- Verified helpline number: `<only after checking official page>`

## Sign-off
- [ ] Primary reviewer verified every condition against official PDF/page
- [ ] Second reviewer independently checked boundary cases (exact limit, limit + 1, unknown)
- [ ] Personas added to `backend/personas.json` and pass `pytest`
- [ ] Translated labels reviewed by a native speaker
