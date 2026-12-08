# DialectGo BI — Documentation Index

Documentation suite for the **Elective 4 – Business Intelligence Final Project**:
**DialectGo Admin Web UI (MacBook) → MySQL 8.4 (`dialectgo_bi`) → Power BI Desktop (Windows via ODBC)**.

---

## Reading Order & Guide

| Doc | Focus | Who needs it |
| :--- | :--- | :--- |
| [01 — Project Overview, Scope & Rubric](./01-project-overview.md) | Requirements, how this differs from the PharmaDali reference, 6-table scope, 6 business questions, 100-point rubric mapping | Everyone |
| [02 — System Architecture](./02-architecture.md) | 2-machine topology, target repo layout (`web/`, `api/`, `database/`, `powerbi/`), Capstone reuse map, REST API contract | Web/API dev |
| [03 — Database Design](./03-database-design.md) | ERD, 6 included tables vs excluded tables, complete MySQL 8.4 DDL (`CHECK`, FKs, `origin`, `reviewed_at`), business rules, Supabase subset seeding | DB & API dev |
| [04 — Web UI Specification](./04-web-ui-spec.md) | Page-by-page forms, controlled dropdowns, validation matrix, UX & accessibility rules | Frontend dev |
| [05 — Setup Guide: MacBook](./05-setup-macos.md) | Installing MySQL 8.4, `bind-address = 0.0.0.0`, macOS firewall, seeding, running `api/` and `web/`, `mysqldump` backups | Mac host |
| [06 — Setup Guide: Windows & Power BI](./06-setup-windows-powerbi.md) | Installing Power BI Desktop & 64-bit MySQL ODBC 8.4, LAN test, System DSN `DialectGo_BI`, Power BI options, publishing & troubleshooting | Power BI dev |
| [07 — Configuration Reference](./07-configuration.md) | Ports, MySQL accounts (`dialectgo_app`, `powerbi_reader`), `my.cnf`, `api/.env.example`, fail-fast Joi `env.js`, `web/.env.example`, `.gitignore` | Both hosts |
| [08 — Power BI Tables & ETL](./08-powerbi-tables-and-etl.md) | Query groups (Staging/Helpers/Dims/Facts), Power Query ETL steps for the 6 tables, quality checklist | Power BI dev |
| [09 — Power BI Data Model & DAX](./09-powerbi-data-model-and-dax.md) | Star schema (`DimDate`, 3 dims, 4 facts), active/inactive relationships, sorting, 6 calculated columns, What-If parameter, 35 DAX measures | Power BI dev |
| [10 — Power BI Visual Design Plan](./10-visual-design-plan.md) | DialectGo theme JSON, 1280×720 template, 16 visuals (12 core + 4 extra) across 4 pages, 2 drill-throughs, custom tooltip, interactive features | Power BI dev |
| [11 — Roadmap & Demo Script](./11-demo-and-implementation-roadmap.md) | Dec 7–11 build schedule, Dec 12 morning pre-flight checklist, 5-minute live presentation script | Whole team |
| [12 — Power BI Remote MySQL ODBC Setup Guide](./12-powerbi-remote-odbc-guide.md) | End-to-end guide for connecting Power BI Desktop to a remote MySQL host via 64-bit ODBC, selective column imports, offline caching, and collaboration workflow | Power BI dev |

---

## Reference Materials (Archived / Superseded)

- [docs/reference/pharmadali/](./reference/pharmadali/architecture.md) — Archived PharmaDali BI docs (Laravel/Vue pharmacy POS reference; superseded by `01`–`11`).
- [power_bi_visual _design_plan.md](../power_bi_visual%20_design_plan.md) — Earlier root visual plan covering all 18 Capstone tables; superseded for this repository by [10 — Power BI Visual Design Plan](./10-visual-design-plan.md) (scoped to the 6 Web-UI-backed tables).
- [.agent/skills/mysql-powerbi-integration/](../.agent/skills/mysql-powerbi-integration/SKILL.md) — Earlier Capstone-branch integration skill (`DB_DRIVER=mysql` toggle); useful reference for the Supabase export script when adapting it into `scripts/export-supabase-subset.mjs`.
