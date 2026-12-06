# 02 — System Architecture

DialectGo BI has three tiers on two machines.

- The **MacBook** hosts the transactional side: the Web UI, the API, and MySQL.
- The **Windows laptop** hosts the analytical side: Power BI Desktop, which reads MySQL over the local network.

---

## 1. System Overview

```mermaid
flowchart LR
    subgraph MAC["MacBook (Web UI host)"]
        W["web/ (React 19 + Vite)<br/>DialectGo Admin forms<br/>:5173"]
        A["api/ (Express 5 + mysql2)<br/>Validation + business rules<br/>:5001"]
        D[("MySQL 8.4<br/>dialectgo_bi<br/>:3306")]
        W -->|"/api proxy (JSON + JWT)"| A
        A -->|"INSERT / UPDATE / DELETE<br/>user: dialectgo_app"| D
    end
    subgraph WIN["Windows laptop (Power BI host)"]
        O["MySQL Connector/ODBC 8.4<br/>System DSN: DialectGo_BI"]
        P["Power BI Desktop<br/>Power Query ETL → Model → DAX → Report"]
        O --> P
    end
    D -->|"LAN TCP 3306 (read-only)<br/>user: powerbi_reader"| O
    P -->|"Publish (optional)"| S["Power BI Service"]
    S -->|"Secure embed iframe"| W
```

| Layer | Brief's name | Component | Responsibility |
| :--- | :--- | :--- | :--- |
| 1 | Data Input Layer | `web/` | Forms, client-side validation, tables, and the embedded Power BI page |
| 1b | (API) | `api/` | Authentication, server-side validation (Joi), business rules (review workflow, duplicate checks), parameterized SQL |
| 2 | Data Storage Layer | MySQL `dialectgo_bi` | Single source of truth. Enforces integrity with FKs, CHECKs, NOT NULL, and defaults. |
| 3 | Visualization Layer | Power BI Desktop (Windows) | Import over ODBC, Power Query cleansing, star schema, DAX, and an interactive report |

---

## 2. Data Flow (Matches the Brief's "Data Flow Summary")

```mermaid
sequenceDiagram
    autonumber
    actor Admin
    participant Web as Web UI (Mac)
    participant API as Express API (Mac)
    participant DB as MySQL (Mac)
    participant PBI as Power BI Desktop (Windows)
    Admin->>Web: Fill form (e.g. Add Dictionary Entry)
    Web->>Web: Client validation (required, lengths, dropdowns)
    Web->>API: POST /api/dictionary (JWT)
    API->>API: Joi validation + duplicate check
    API->>DB: INSERT (parameterized)
    DB-->>API: OK (FK/CHECK enforced)
    API-->>Web: 201 Created → toast + table refresh
    Admin->>PBI: Home ➔ Refresh
    PBI->>DB: SELECT via ODBC (powerbi_reader)
    PBI->>PBI: Re-run Power Query steps → model → measures
    PBI-->>Admin: KPIs and visuals update
```

> [!IMPORTANT]
> Power BI uses **Import mode**. Visuals change only after **Home ➔ Refresh** in Power BI Desktop. For the demo, show the Web UI insert first, then click Refresh.

---

## 3. Target Repository Structure

```text
DialectGo-BI-Finals/
├── web/                         # NEW: data-entry Web UI (ported from archive/capstone/admin/)
│   ├── src/
│   │   ├── components/          # Sidebar, Modal, ConfirmDialog, ReasonDialog, Toast, Pagination, skeletons
│   │   ├── pages/               # Login, Dictionary (default), DialectCorpus, WikiSubmissions, PowerBIReport
│   │   ├── services/            # apiService.js, authService.js
│   │   ├── constants/           # options.js (POS, wiki categories, corpus dialects/contexts/sentiments)
│   │   ├── App.jsx  main.jsx  index.css
│   ├── .env.example             # VITE_API_BASE_URL, VITE_POWERBI_EMBED_URL
│   └── vite.config.js           # /api proxy → http://localhost:5001
├── api/                         # NEW: REST API (ported from archive/capstone/backend/)
│   ├── src/
│   │   ├── config/              # env.js (Joi, frozen), db.js (mysql2 pool), logger.js (pino)
│   │   ├── middlewares/         # auth, role, validate, error, rateLimiter
│   │   ├── validators/          # auth, dictionary, corpus, wiki Joi schemas
│   │   ├── models/              # DAO SQL only (profile, language, dictionary, corpus, wiki)
│   │   ├── services/            # business rules + transactions
│   │   ├── controllers/         # thin HTTP adapters
│   │   ├── routes/              # auth, languages, dictionary, corpus, wiki + index.js
│   │   ├── utils/AppError.js
│   │   ├── app.js               # Express app (no listen)
│   │   └── server.js            # bootstrap: DB ping → listen
│   ├── tests/                   # Jest + Supertest (health)
│   └── .env.example
├── database/
│   ├── migrations/              # Ordered SQL table migrations (000001–000006)
│   ├── factories/               # Entity factory builders for tests & --demo seeding
│   ├── seeders/                 # DatabaseSeeder, LanguageSeeder, AdminUserSeeder, DemoDataSeeder
│   ├── lib/dbClient.js          # Shared MySQL runner connection helper
│   ├── migrate.mjs              # Migration CLI (npm run db:migrate / db:fresh)
│   ├── seed.mjs                 # Seeder CLI (npm run db:seed / db:seed:demo)
│   ├── .gitignore               # Ignores generated 04_capstone_seed.sql & backups
│   ├── 01_schema.sql            # Combined 6-table DDL (Workbench convenience)
│   ├── 02_users.sql             # dialectgo_app + powerbi_reader accounts
│   ├── 03_reference_seed.sql    # languages + 1 admin account
│   └── 04_capstone_seed.sql     # generated from the Supabase subset export (gitignored: contains PII)
├── scripts/
│   └── export-supabase-subset.mjs   # adapted from .agent/skills/mysql-powerbi-integration/scripts
├── powerbi/
│   ├── DialectGo_BI.pbix
│   ├── DialectGo_Theme.json
│   └── screenshots/             # one PNG per page for the paper/slides
├── docs/                        # ← you are here
├── archive/capstone/            # Archived Capstone snapshot (admin/ & backend/, gitignored)
└── README.md
```

> [!NOTE]
> `archive/capstone/admin/` and `archive/capstone/backend/` are stored as an **archived, gitignored read-only reference snapshot**. Copy/adapt useful files into `web/` and `api/` (see the reuse map below). `archive/capstone/backend/` contains `.env` secrets and `app/config/gcp-key.json`, which are excluded by `.gitignore`.

---

## 4. Capstone Reuse Map

### 4.1 `admin/` → `web/`

| Capstone file | Action | Notes |
| :--- | :--- | :--- |
| `src/index.css` | **Copy as-is** | The full "White & Gold" design system (CSS variables, cards, tables, badges, modals). The Power BI theme reuses these colors. |
| `src/App.jsx` | **Copy + trim** | Keep layout/navbar; land directly on **Dictionary** with only 4 focused tabs (`Dictionary`, `Dialect Corpus`, `Wiki Moderation`, `Power BI`). |
| `src/components/Sidebar.jsx` | **Copy + edit** `MENU` | 4-item navigation; profile fetch → `GET /api/auth/me`. |
| `src/components/fallbacks/*Skeleton.jsx` | **Copy** | Loading states |
| `src/pages/Login.jsx` | **Copy + edit** | POST `/api/auth/login` (email + password) |
| `src/services/apiService.js`, `authService.js` | **Copy** | Already JWT-based, with 401 → logout |
| `src/pages/DictionaryManagement.jsx` | **Port → `Dictionary.jsx`** | Add POS dropdown, server-side search/filter, duplicate warning, and **paired `dictionary_translations` management** inside the same page & entry modal. Replace `confirm()` with `ConfirmDialog`. |
| `src/pages/WikiManagement.jsx` | **Port → `WikiSubmissions.jsx` + `DialectCorpus.jsx`** | Move the read-only corpus tab into a full-CRUD `DialectCorpus.jsx` page; keep Wiki moderation here with Create/Edit, language select, rejection reason, and **Promote to Corpus**. |
| `src/pages/PowerBIReport.jsx` | **Copy** | Already embeds `VITE_POWERBI_EMBED_URL` |
| `lib/supabase.js`, `utils/authFetch.js`, `hooks/useAuthenticatedFetch.js`, `pages/Analytics.jsx`, `pages/Notifications.jsx`, `pages/Dashboard.jsx`, `pages/UserManagement.jsx`, `pages/TranslationManagement.jsx` | **Drop** | Out of scope for the focused BI data-entry subset |
| deps `@supabase/supabase-js`, `chart.js`, `react-chartjs-2`, `@uiw/react-json-view`, `dotenv` | **Drop** | Keep `react`, `react-dom`, `lucide-react`, Vite, ESLint |

### 4.2 `backend/` → `api/`

| Capstone file | Action | Notes |
| :--- | :--- | :--- |
| `app/config/mysql.js` | **Port → `config/db.js`** | Lazy `mysql2/promise` pool, `dateStrings`, and `namedPlaceholders` |
| `admin/services/admin.mysql.service.js` | **Split** into `models/*.model.js` (SQL) and `services/*.service.js` (rules) | Already has working MySQL queries for dictionary, wiki, translations, users, and languages |
| `admin/controllers/admin.controller.js` | **Split** per resource | Use thin controllers with `try/catch → next(err)` |
| `admin/routes/admin.route.js` | **Split** per resource | Same `verifyToken + authorizeRole('admin')` guard |
| `app/middlewares/role.middleware.js`, `validate.middleware.js`, `error.middleware.js`, `rateLimiter.middleware.js` | **Copy** | |
| `app/middlewares/auth.middleware.js` | **Copy JWT branch only** | Remove the Supabase fallback |
| `app/controllers/auth.controller.js` (login) | **Rewrite** | bcrypt compare against `profiles.password_hash` → sign JWT `{ id, email, role }` |
| `app/index.js` | **Split** → `app.js` + `server.js` | Keep `helmet` and `cors` (explicit `ALLOWED_ORIGINS`) and `express.json({ limit: '100kb' })` |
| `app/models/corpus.model.js`, `wiki.model.js` (promote logic) | **Reference** | Column names and `promoteToCorpus` mapping from `dialect_submissions` → `dialect_corpus` |
| All translation/AI/OCR/TTS/Groq/Gemini/email/session/security/game services, `gcp-key.json`, `eng.traineddata`, `clean_dialect_corpus.csv` | **Drop** (`clean_dialect_corpus.csv` only as optional reference) | Not part of the BI runtime |

**API dependencies:** `express`, `mysql2`, `bcryptjs`, `jsonwebtoken`, `joi`, `helmet`, `cors`, `express-rate-limit`, `dotenv`, `pino`, `pino-pretty` (dev), `http-status-codes`. Dev dependencies: `jest`, `supertest`, `nodemon`.

---

## 5. Backend Layering (`api/src`)

The API follows the workspace's MVC and config skills (`.agent/skills/MVC/*`, `.agent/skills/config-setup`):

| Layer | Directory | Rule |
| :--- | :--- | :--- |
| Config | `config/` | `env.js` validates `.env` with Joi and fails fast at boot. The exported object is frozen. `db.js` exports a single pool. `logger.js` uses pino and redacts `password` and `authorization`. |
| Routes | `routes/` | `router.use(verifyToken, authorizeRole('admin'))`, then `validate(schema)` per endpoint |
| Validators | `validators/` | Joi schemas. Enum values come from the same lists as the DB `CHECK` constraints. |
| Controllers | `controllers/` | Extract `req` → call the service → `res.status(StatusCodes.X).json({ success, data })` |
| Services | `services/` | Business rules: review transitions, duplicate detection, stamping `reviewed_by`/`reviewed_at`, transactions |
| Models | `models/` | Parameterized SQL only (`?` placeholders). No business logic. Errors are thrown, not swallowed. |
| Errors | `utils/AppError.js` + `middlewares/error.middleware.js` | Operational errors → 4xx with a message. Unknown errors → 500 with a generic message; the stack is logged only. |

---

## 6. REST API Contract

All routes are prefixed with `/api`. Every route except `/health` and `/auth/login` requires `Authorization: Bearer <JWT>` and `role = admin`.

| Method | Route | Purpose | Table(s) |
| :--- | :--- | :--- | :--- |
| GET | `/health` | Liveness + `SELECT 1` | — |
| POST | `/auth/login` | Email + password → JWT | `profiles` |
| GET | `/auth/me` | Current admin profile (sidebar) | `profiles` |
| GET | `/languages` | Active languages lookup for dropdowns | `languages` |
| GET / POST / PUT / DELETE | `/dictionary`, `/dictionary/:id` | Dictionary CRUD (includes paired `dictionary_translations` counts & atomic create/link) | `dictionary_entries`, `dictionary_translations` |
| GET / POST / DELETE | `/dictionary/:id/translations`, `/dictionary/:id/translations/:linkId` | Manage paired cross-language links (and optional reverse link) for a word | `dictionary_translations` |
| GET | `/dictionary/pairs` | List cross-language translation pairs (for the Pairs tab on Dictionary page) | `dictionary_translations` |
| GET | `/dictionary/check-duplicate?term=&language_id=` | Duplicate warning before save | `dictionary_entries` |
| GET / POST / PUT / DELETE | `/wiki`, `/wiki/:id` | Wiki submission CRUD | `dialect_submissions` |
| PATCH | `/wiki/:id/review` | `{ decision: 'verified' \| 'rejected', rejection_reason? }` | `dialect_submissions` |
| POST | `/wiki/:id/promote` | Promote a verified submission into `dialect_corpus` inside a transaction | `dialect_submissions`, `dialect_corpus` |
| GET / POST / PUT / DELETE | `/corpus`, `/corpus/:id` | Dialect corpus CRUD (filters: `language_id`, `dialect`, `context_tag`, `status`, `q`) | `dialect_corpus` |
| GET | `/corpus/check-duplicate?source_text=&dialect=` | Duplicate warning before saving a corpus rule | `dialect_corpus` |

Response envelope: `{ "success": true, "data": ..., "count"?: n }`. Error envelope: `{ "success": false, "message": "..." }`.

---

## 7. Security & Integrity Summary

- Passwords are hashed with **bcrypt** (cost 10). The JWT is signed with `JWT_SECRET` and expires after `JWT_EXPIRES_IN` (default `8h`).
- **Least privilege in MySQL:** the API uses `dialectgo_app` (SELECT/INSERT/UPDATE/DELETE only). Power BI uses `powerbi_reader` (SELECT only). `root` is never used by applications.
- All SQL is parameterized. Joi rejects unknown keys (`stripUnknown`).
- `helmet`, an explicit CORS allow-list, a 100 kb JSON limit, and a rate limit on `/auth/login`.
- Power Query **removes** `email` and `password_hash` before load, so no PII reaches the `.pbix` or the published report.

