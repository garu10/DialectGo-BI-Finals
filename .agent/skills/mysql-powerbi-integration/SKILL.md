---
name: mysql-powerbi-integration
description: >-
  Guides temporary local MySQL database switching (DB_DRIVER=mysql), DialectGo Admin
  CRUD form completion, Power BI MySQL Connector/ODBC connectivity, Power Query ETL,
  Star Schema modeling, DAX measures, 10+ visual dashboard design, and Power BI
  embedding in DialectGo Admin for the Elective 4 Business Intelligence Final Project.
  Use when asked to connect DialectGo Admin to local MySQL, seed MySQL from Supabase
  or SQL, wire Power BI to DialectGo data, embed Power BI reports into the Admin UI,
  or implement/present the BI Final Project.
---

# DialectGo BI Final Project: Web UI ➔ MySQL ➔ Power BI Integration

Runbook for integrating **DialectGo Admin** (Web UI), a **temporary local MySQL 8.0 database**, and **Microsoft Power BI** to satisfy the PUP Sto. Tomas *Elective 4 – Business Intelligence* Final Project (Dr. Melani L. Castillo; Presentation: December 12, 10:00 AM onwards).

## 0. Git Isolation & Safety Rules

Never apply temporary MySQL changes directly onto `main`, `fix/*`, or an unmerged Capstone PR.

1. Inspect current state: `git status --short` and `git branch`.
2. Branch cleanly from `main` (or `dev-ralph`):
   ```bash
   git switch -c feat/bi-mysql-final-project main
   ```
3. Keep `DB_DRIVER=supabase` as the fallback default in code so flipping `.env` switches seamlessly between production Capstone (Supabase) and the BI Final Project demo (local MySQL).

---

## 1. Final Project Requirements & 100-Point Rubric

System Flow: **1. Web UI (`INSERT`/`UPDATE`/`DELETE`) ➔ 2. MySQL Database ➔ 3. Power BI (Connector/ODBC, ETL, Model, DAX, Interactive Dashboard)**

| Rubric Criterion | Excellent Target | Pts | How DialectGo Satisfies It |
|---|---|---|---|
| **Data Import & ETL (Power Query)** | Multiple ETL steps (clean, transform, merge, append, types, dedup), zero errors | **20** | Clean `dictionary_entries`, `dialect_submissions`, `translation_history`, `profiles`; Merge `languages`; Append Wiki + Recommendations |
| **Data Model & Relationships** | Proper relational star/snowflake schema with valid PK/FK links | **10** | `DimDate`, `languages`, `profiles` (`1:*`) linked to fact tables (`USERELATIONSHIP` for source vs target language) |
| **Measures & Calculations (DAX)** | Extensive measures & calculated columns yielding actionable insights | **20** | `DimDate`, 2+ calculated columns, 12+ DAX KPIs (`%` verification, hallucination rate, MoM `DATEADD`, `USERELATIONSHIP`) |
| **Dashboard Design & Visuals** | Consistent layout, easy navigation, **>10 relevant visuals** (min 10) | **40** | 3-page DialectGo-themed Power BI report (`#421C00` / `#D97706`) with **15 visuals** |
| **Interactive Features** | Slicers, filters, drill-through, custom tooltips, bookmarks | **20** | Synced slicers, page nav buttons, Dialect Deep-Dive drill-through, custom tooltip page, Reset/View bookmarks |

---

## 2. Architecture & Integration Ways

### A. Temporarily Using MySQL as DialectGo's Local Database

DialectGo's existing auth pipeline makes temporary local MySQL switching clean:
- `backend/app/middlewares/auth.middleware.js` (`verifyToken`) **already** validates custom `JWT_SECRET` tokens (`{ id, email, role }`) before falling back to Supabase.
- `backend/app/middlewares/role.middleware.js` (`authorizeRole`) **already** authorizes `req.user.role === 'admin'` directly from that JWT without querying Supabase.
- `bcryptjs` (`^3.0.3`) and `jsonwebtoken` (`^9.0.3`) are **already installed** in `backend/package.json`. Only `mysql2` is needed.

**Integration options:**
1. **Recommended — Dual-Driver Service Adapter (`DB_DRIVER=mysql` | `supabase`):** Keep `AdminService` (`backend/app/services/admin.service.js`) and `HallucinationAnalyticsService` (`backend/admin/services/hallucinationAnalytics.service.js`) behind an env switch, route `POST /api/auth/login` and `GET /api/v1/users/profile` (or `/api/users/profile` on `dev-ralph`) to MySQL `profiles`, and bypass Supabase `connectDB()` health check when `DB_DRIVER=mysql`. Seed MySQL strictly from **real DialectGo Supabase exports** (zero dummy data) so the demo runs 100% offline.
2. **Alternative — Dual-Write Mirror:** Keep Supabase as primary and mirror writes into local MySQL; requires live internet and risks divergence if a write fails on one side.
3. **Runtime Options:** Local MySQL 8.0 Server via DBngin / Homebrew (`brew install mysql`) / XAMPP or Docker `mysql:8.0` bound to `0.0.0.0:3306`.

### Ways to Export Supabase Data & Import into MySQL (No Dummy Data)

1. **Way 1 (Fastest — 1-Command Self-Contained `.sql` File):** Run [`./scripts/export-supabase-to-mysql.mjs`](./scripts/export-supabase-to-mysql.mjs) using `backend/.env` (`SUPABASE_SERVICE_ROLE_KEY`). It exports all real Supabase tables + backfills `profiles.email` from `auth.users` + bundles [`./references/mysql-schema.sql`](./references/mysql-schema.sql) into a single MySQL-ready `.sql` file.
2. **Way 2 (From Supabase Dashboard `.csv` Exports):** Export tables as `.csv` from Supabase Studio ➔ run `export-supabase-to-mysql.mjs --from-csv <dir>` to normalize PostgreSQL timestamps (`+00`), booleans (`true`/`false`), JSON fields, and local admin password hashes into a single `.sql` file for MySQL Workbench (*Data Import ➔ Import from Self-Contained File*) or `mysql` CLI.
3. **Way 3 (From Supabase CLI / `pg_dump` `.sql`):** Standard `pg_dump` outputs PostgreSQL syntax (`COPY ... FROM stdin`, `TIMESTAMPTZ`, `::jsonb`, `public.`), which MySQL rejects directly. Use Way 1 or Way 2 instead of raw `pg_dump`.

### B. Integrating Power BI with DialectGo Admin

1. **Data Layer — MySQL ➔ Power BI Desktop (Required by Rubric):**
   - Connect via **MySQL ODBC 8.0/8.4 Unicode Driver (64-bit DSN)** or **MySQL Connector/NET 8.0.x**.
   - **macOS Constraint:** Power BI Desktop runs only on **Windows**. Use one of three team topologies:
     - *Mac + Windows Teammate LAN:* Mac runs DialectGo + MySQL (`0.0.0.0:3306`); Windows laptop on the same hotspot/LAN connects Power BI Desktop to `<Mac-LAN-IP>:3306`.
     - *Windows VM on Mac:* Parallels/UTM/VMware running Power BI Desktop pointing to Mac host IP (`3306`).
     - *All-in-One Windows Presentation Laptop:* Clone `feat/bi-mysql-final-project`, run MySQL + Node backend + Admin UI + Power BI Desktop on one Windows machine.
2. **UI Layer — Power BI ➔ DialectGo Admin (3 Embed Ways):**
   - **Option 1 (Recommended for Defense): Secure Org `<iframe>`** — Publish `.pbix` to Power BI Service (*Embed report → Website or portal*), place URL in `VITE_POWERBI_EMBED_URL`, render inside a new `Power BI` tab (`admin/src/pages/PowerBIReport.jsx`). Pair with Power BI Desktop during demo for 1-click live ODBC **Refresh** without needing an On-Premises Data Gateway.
   - **Option 2: Publish to Web (Public `<iframe>`)** — Zero sign-in prompt inside the iframe; **must** scrub/mask PII (`profiles.email`, names) in Power Query first.
   - **Option 3: `powerbi-client-react` SDK + Azure Entra ID Embed Token** — Enterprise App-Owns-Data flow; overkill for an elective demo unless Azure tenant credentials are already provisioned.

---

## 3. Execution Runbook

### Phase 1 — Export Real Supabase Data & Import into MySQL (Zero Dummy Data)
1. Start MySQL 8.0 locally (DBngin, Homebrew, XAMPP, or Docker) listening on `0.0.0.0:3306`.
2. Generate your self-contained MySQL `.sql` export file from DialectGo's real Supabase data (either live via API or from exported Supabase Dashboard CSVs):
   ```bash
   cd backend
   node ../.agent/skills/mysql-powerbi-integration/scripts/export-supabase-to-mysql.mjs --out ./exports/dialectgo_supabase_mysql.sql
   ```
   *(Or pass `--from-csv ./supabase-csvs` if you already downloaded `.csv` files from Supabase Table Editor.)*
3. Import the generated `.sql` file into MySQL (`mysql -u root -p < backend/exports/dialectgo_supabase_mysql.sql` or MySQL Workbench **Server ➔ Data Import ➔ Import from Self-Contained File**), and create the read-only `powerbi_reader` account (see [`./references/mysql-schema.sql`](./references/mysql-schema.sql)).

### Phase 2 — Wire Backend `DB_DRIVER=mysql` Adapter & Offline Auth
Follow [`./references/backend-mysql-adapter.md`](./references/backend-mysql-adapter.md):
1. Install `mysql2` in `backend/` (`npm install mysql2`).
2. Add `DB_DRIVER=mysql`, `MYSQL_*`, and `JWT_SECRET` to `backend/.env` (and extend Joi validation in `backend/app/config/env.js` if working on `dev-ralph`).
3. Create `backend/app/config/mysql.js` and update `backend/app/config/db.js` so `connectDB()` tests `mysqlPool.query('SELECT 1')` when `DB_DRIVER === 'mysql'`.
4. Update `backend/app/controllers/auth.controller.js` (`POST /api/auth/login`) and `backend/app/controllers/user.controller.js` (`getProfile`) to authenticate via `profiles.password_hash` + `bcryptjs` + `JWT_SECRET`.
5. Implement `backend/admin/services/admin.mysql.service.js` and switch `backend/app/services/admin.service.js` + `backend/admin/services/hallucinationAnalytics.service.js` based on `DB_DRIVER`.

### Phase 3 — Complete DialectGo Admin Web UI Data-Entry Forms
1. **Fix Missing FK Field in `admin/src/pages/DictionaryManagement.jsx`:** Add a `<select>` bound to `formData.language_id` (populated from `GET /api/admin/languages`) inside the Add/Edit modal so every `INSERT`/`UPDATE` links cleanly to `languages(id)` in MySQL and Power BI.
2. **Verify All CRUD Flows:**
   - `DictionaryManagement.jsx`: Add (`POST`), Edit (`PUT`), Delete (`DELETE`).
   - `WikiManagement.jsx`: Verify/Reject (`PUT`), Delete Corpus (`DELETE`), plus optional `+ Add Submission` modal.
   - `TranslationManagement.jsx`: Approve/Reject (`PUT`); on `dev-ralph`, `TranslationFormModal.jsx` also edits suggested translations and rejection reasons.
   - `UserManagement.jsx`: Change Role (`PUT`) and Enable/Disable (`PUT`).
3. *(Optional)* Add `admin/src/pages/PowerBIReport.jsx` + menu item in `Sidebar.jsx` & `App.jsx` for embedded dashboard viewing. Note: if serving `admin` behind `backend/app/index.js`, extend `helmet` `frameSrc` CSP to allow `https://app.powerbi.com`.

### Phase 4 — Connect Power BI, Build ETL, Model, DAX, Visuals & Interactivity
Follow [`./references/powerbi-rubric-playbook.md`](./references/powerbi-rubric-playbook.md) end-to-end for:
1. ODBC/Connector setup (plus `powerbi_reader` user).
2. 6 Power Query ETL steps (Trim/Clean, Case Normalization, Null Replacement, Date/Time Typing, Deduplication, Merge + Append).
3. Star Schema relationships & `USERELATIONSHIP`.
4. `DimDate`, Calculated Columns, and 12+ DAX Measures.
5. 3-page report with **15 visuals** (`>10` required) + Synced Slicers, Drill-through, Custom Tooltips, Bookmarks, and a 5-minute December 12 live demo script.

---

## 4. Verification Checklist

Run these checks before presentation:

1. **MySQL Schema & Seed Check:**
   ```bash
   mysql -u root -p -e "USE dialectgo_bi; SHOW TABLES; SELECT COUNT(*) AS entries FROM dictionary_entries;"
   ```
2. **Backend Syntax & Health Check:**
   ```bash
   cd backend && node --check app/config/mysql.js app/config/db.js app/controllers/auth.controller.js app/services/admin.service.js
   ```
   Start server (`npm run dev`) and confirm MySQL pool connection succeeds with Supabase offline.
3. **Web UI ➔ MySQL Live CRUD Check:**
   - Log into DialectGo Admin (`admin/src/pages/Login.jsx`), add a new dictionary word with a selected Language, edit it, verify a Wiki submission, and confirm the new row appears in `mysql` (`SELECT * FROM dictionary_entries ORDER BY id DESC LIMIT 5;`).
4. **Admin Frontend Build Check:**
   ```bash
   cd admin && ./node_modules/.bin/vite build --outDir ../.build-check && rm -rf ../.build-check
   ```
5. **Power BI Live Refresh Check:**
   - Insert/edit a row in DialectGo Admin ➔ click **Refresh** in Power BI Desktop ➔ verify KPI Cards and bar charts increment with zero Power Query errors.

