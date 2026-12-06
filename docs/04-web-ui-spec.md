# 04 — Web UI Specification (Data Entry Layer)

The Web UI is a **focused, 4-tab DialectGo BI Admin** hosted on macOS. It reuses the Capstone's "White & Gold" CSS design system (`web/src/index.css`) and omits unused modules and chart widgets (analytics live in Power BI).

---

## 1. Navigation (Focused 4-Tab Workspace)

After signing in, admins land directly on **Dictionary** (just as PharmaDali lands on POS).

| Sidebar item | Page component | MySQL table(s) | Main actions |
| :--- | :--- | :--- | :--- |
| **Dictionary** *(default)* | `Dictionary.jsx` | `dictionary_entries`, `dictionary_translations` | Full CRUD for entries + pair cross-language translations in the same page & modal |
| **Dialect Corpus** | `DialectCorpus.jsx` | `dialect_corpus` | Full CRUD for colloquial/slang canonicalization rules |
| **Wiki Moderation** | `WikiSubmissions.jsx` | `dialect_submissions` | Full CRUD + Verify/Reject with reason + **Promote to Corpus** |
| **Power BI** | `PowerBIReport.jsx` | — | Embedded Power BI report iframe |

---

## 2. Shared UI Components & Controlled Vocabularies

- `Modal.jsx` — Esc-closable accessible modal dialog
- `ConfirmDialog.jsx` — Danger confirmation replacing `window.confirm()`
- `ReasonDialog.jsx` — Rejection modal requiring a 5–255 char explanation
- `Toast.jsx` — Success/error toast after every mutation
- `Pagination.jsx` — Server-side page controls

Controlled dropdown vocabularies live identically in `web/src/constants/options.js` and `api/src/constants/options.js` (`PARTS_OF_SPEECH`, `WIKI_CATEGORIES`, `WIKI_TYPES`, `CORPUS_DIALECTS`, `CORPUS_CONTEXTS`, `SENTIMENT_CATEGORIES`, `CORPUS_WEIGHTS`, `CORPUS_STATUSES`).

---

## 3. Page Specifications

### 3.1 Login (`Login.jsx`)
- Email + Password → `POST /api/auth/login` (bcrypt + local JWT, rate-limited).
- Requires `role = 'admin'` and `is_disabled = 0`. Stores JWT in `localStorage` and opens **Dictionary**.

### 3.2 Dictionary & Translation Pairs (`Dictionary.jsx`)
- **Stats Strip:** Total Entries, Translation Pairs, Linked Entries, Unlinked Entries.
- **Two Sub-Tabs on One Page:**
  1. **Entries (`dictionary_entries`):** Filter by search term, Language, POS, Link Status (`linked`/`unlinked`). Each row displays a clickable **`n paired`** badge.
  2. **Translation Pairs (`dictionary_translations`):** Filter by search term, Source Language, Target Language, with **Unlink** action.
- **Unified Add / Edit Modal:**
  - Entry fields: `word_term`*, `language_id`*, `part_of_speech`* (normalized dropdown), `definition`, `example_usage`.
  - Live duplicate check on blur (`GET /api/dictionary/check-duplicate`) with *"Save anyway (homonym)"* override.
  - **Paired Translations section inside the same modal:** view/remove linked target words, live-search existing entries in *other* languages (same-language pairing blocked), optional `context_note`, bidirectional reverse-link toggle, and **"+ Quick-create & pair new word"** (creates both entries + link atomically in a transaction).

### 3.3 Dialect Corpus (`DialectCorpus.jsx`)
- **Stats Strip:** Total Corpus Rules, Validated Rules, Tagalog Family, Cebuano Family.
- **Filters:** Search (`source_text`/`standard_term`), Dialect, Context Domain, Status (`validated`/`draft`/`archived`).
- **Add / Edit Modal:** `source_text`*, `standard_term`, `dialect_translation`, `dialect`*, `language_id` (auto-inferred from dialect or manual), `part_of_speech`, `context_tag`*, **Sentiment Category** (named dropdown mapped to scores `0–15` from `sentiment_categories.json`), **Priority Weight** (`1.0`–`2.0`), `status`, `region`, plus live duplicate check (`GET /api/corpus/check-duplicate`).

### 3.4 Wiki Moderation (`WikiSubmissions.jsx`)
- **Stats Strip & Status Tabs:** All, Pending, Verified, Rejected.
- **Filters:** Search (term/translation/region), Language, Category.
- **Actions:** Add/Edit submission (editing a reviewed item resets it to `pending`), **Verify**, **Reject** (`ReasonDialog`), **Promote to Corpus** (verified non-Question items promote atomically into `dialect_corpus` with `promoted_from_submission_id`), and Delete.

### 3.5 Power BI (`PowerBIReport.jsx`)
- Displays the embedded Power BI Service iframe when `VITE_POWERBI_EMBED_URL` is set in `web/.env`, or shows setup instructions.
