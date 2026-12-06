# DialectGo BI — Elective 4 Business Intelligence Final Project

Integrated **Web UI → MySQL → Power BI** system built on a curated **6-table** subset of the DialectGo Capstone platform (**Dictionary + Paired Translations**, **Dialect Corpus**, **Wiki Moderation**, and **Power BI**).

- **MacBook (Web UI Host):** `web/` (React 19 + Vite 8) + `api/` (Express 5 + `mysql2`) + **MySQL 8.4** (`dialectgo_bi`)
- **Windows Laptop (Power BI Host):** **Power BI Desktop** connected to the Mac's MySQL over LAN via **64-bit MySQL Connector/ODBC**

---

## Repository Structure

```text
DialectGo-BI-Finals/
├── api/                 # Express 5 REST API (MVC layering, Joi validation, JWT auth, mysql2)
├── web/                 # DialectGo Admin Web UI (data-entry & moderation forms + Power BI embed)
├── database/            # Numbered SQL migrations/, factories/, seeders/, migrate.mjs, seed.mjs, and 01–03.sql
├── scripts/             # Supabase-to-MySQL 6-table subset exporter
├── powerbi/             # DialectGo Power BI theme JSON + report screenshots
├── docs/                # Complete architecture, setup, ETL, DAX, visual plan & demo guides
└── archive/capstone/    # Read-only Capstone snapshot (admin/ & backend/, gitignored)
```

---

## Quick Start (macOS Host)

1. Read [docs/README.md](./docs/README.md) for the full documentation index.
2. Follow [docs/05-setup-macos.md](./docs/05-setup-macos.md) to configure MySQL 8.4 (`bind-address = 0.0.0.0`), run `database/01_schema.sql`–`03_reference_seed.sql`, and create `.env` files from `api/.env.example` and `web/.env.example`.
3. Install dependencies and start both API (`:5001`) and Web UI (`:5173`):

```bash
npm run install:all
npm run dev
```

4. Follow [docs/06-setup-windows-powerbi.md](./docs/06-setup-windows-powerbi.md) on the Windows laptop to configure the `DialectGo_BI` ODBC DSN and build the Power BI dashboard.
