# 11 — Implementation Roadmap & Presentation Script

**Target presentation:** December 12, 10:00 AM onwards (5 days from Dec 7).
Work in **two parallel tracks** once the MacBook's MySQL database is up: Track A builds the Web UI + API on the Mac; Track B builds Power BI on the Windows laptop.

---

## 1. Implementation Roadmap (Dec 7 – Dec 11)

```mermaid
gantt
    title DialectGo BI Build Schedule (Dec 7 – Dec 11)
    dateFormat  YYYY-MM-DD
    section Foundation (Mac)
    Repo hygiene (.gitignore) + MySQL 8.4 + LAN setup      :a1, 2026-12-07, 1d
    Schema (01-03.sql) + subset export (04_seed.sql)       :a2, 2026-12-07, 1d
    section Backend & Web UI (Mac)
    api/ scaffold (config, auth, dictionary, language)     :b1, 2026-12-08, 1d
- **Power BI:** 16 visuals across 4 pages (3 data-entry pages + Power BI) backed by **6 curated MySQL tables**.
    section Integration & Rehearsal
    End-to-end CRUD -> Refresh test + Publish + Backup     :d1, 2026-12-11, 1d
```

### Day-by-Day Checklist

| Day | MacBook (Web UI + MySQL) | Windows Laptop (Power BI) | Milestone / Gate |
| :--- | :--- | :--- | :--- |
| **Dec 7** | Add `.gitignore`, install MySQL 8.4, set `bind-address=0.0.0.0`, run `01_schema.sql`, `02_users.sql`, export 9 tables (`scripts/export-supabase-subset.mjs`), import `04_capstone_seed.sql` + `03_reference_seed.sql`. | Install Power BI Desktop + 64-bit MySQL ODBC 8.4 driver; test `Test-NetConnection <Mac-IP> -Port 3306`; create `DialectGo_BI` System DSN. | Windows Power BI connects to Mac MySQL over LAN. |
| **Dec 8** | Scaffold `api/` (port `config/`, `middlewares/`, `dictionary` + pairs, `corpus`, `languages`, `auth`); add Joi validators & Jest smoke tests. | Load 9 tables as Staging queries; build `DimLanguage`, `DimSourceLanguage`, `DimUser`, `DimSourceType`, `FactTranslation`, `FactDictionary`, `FactDictTranslation`, `FactModeration`, `FactCorpus` ([doc 08](./08-powerbi-tables-and-etl.md)). | Zero errors in Power Query Column Quality. |
| **Dec 9** | Finish `api/` (`wiki` + promote, `recommendations`, `translations`, `users`, `overview`); start `web/` (`index.css`, `Sidebar`, `Modal`, `ConfirmDialog`, `Dictionary` + pairs, `Users`). | Configure Star Schema relationships, `DimDate`, calculated columns, `Quality Target %` / `Metric Selector` parameters, and `_Measures` ([doc 09](./09-powerbi-data-model-and-dax.md)). | Model validates with zero ambiguous paths. |
| **Dec 10** | Finish `web/` (`WikiSubmissions`, `DialectCorpus`, `TranslationReviews`, `TranslationLogs` + QA Rating, `Languages`, `PowerBIReport`); verify all CRUD + validation rules. | Import `DialectGo_Theme.json`; build Page 1 template + duplicate 5×; build all 18 ★ core visuals + 10 extra + Drill-through/Tooltip/Bookmarks ([doc 10](./10-visual-design-plan.md)). | Full 6-page report complete. |
| **Dec 11** | Team enters real QA ratings & reviews via Web UI; clean up `admin/` and `backend/` snapshot; take `mysqldump` backup; export Power BI screenshots. | Test live **Web UI ➔ MySQL ➔ Power BI Refresh** round-trip; publish `.pbix` to Power BI Service & paste `VITE_POWERBI_EMBED_URL` into `web/.env`. | 5-minute demo rehearsed twice on presentation hotspot. |

---

## 2. Pre-Flight Checklist (Morning of Dec 12, 9:00 AM)

- [ ] Both MacBook and Windows laptop connected to your **dedicated phone hotspot** (never depend on campus Wi-Fi).
- [ ] Run `caffeinate -dis` on the MacBook so it never sleeps during Q&A.
- [ ] Start MySQL (`brew services list`), API (`npm run dev`), and Web UI (`npm run dev -- --host`).
- [ ] Verify `ipconfig getifaddr en0` on the Mac; if it changed from yesterday, update the `DialectGo_BI` System DSN's **TCP/IP Server** on Windows and test connection.
- [ ] Take a quick pre-demo `mysqldump` backup (or keep your clean Dec 11 dump ready to restore if you rehearse live).
- [ ] Open 4 windows ready to switch cleanly:
  1. Browser (Mac/Windows): **DialectGo Admin Web UI** (`http://<Mac-IP>:5173`) logged in.
  2. Terminal / MySQL Workbench: connected to `dialectgo_bi` with verification queries staged.
  3. **Power BI Desktop** (Windows): `DialectGo_BI.pbix` open on Page 1.
  4. *(Optional)* Web UI **Power BI** tab showing the published snapshot.

---

## 3. Five-Minute Live Presentation Script

| Time | Screen | Action & Talking Points | Rubric Line Proved |
| :-: | :--- | :--- | :--- |
| **0:00 – 0:45** | Architecture / Overview | Show the 3-tier setup: Mac hosts DialectGo Admin (`React`) + `Express/MySQL 8.4` (**6** curated Capstone tables); Windows connects over LAN via 64-bit `MySQL ODBC` to Power BI Desktop. | System Overview (3 integrated components) |
| **0:45 – 1:45** | Web UI (`web/`) | 1) On **Dictionary**, click **+ Add Entry & Pair**, pick *Cebuano*, type a new term **and pair it with an existing Tagalog word** (`dictionary_translations`) inside the same modal.<br>2) On **Wiki Moderation**, **Verify** one `Pending` submission and click **Promote** to send it into `dialect_corpus`.<br>3) On **Dialect Corpus**, add or edit a regional slang rule using the Sentiment Category & Weight dropdowns. | Requirement 1: Web UI (`INSERT`/`UPDATE` + validation) |
| **1:45 – 2:15** | MySQL CLI / Workbench | Run `SELECT id, word_term, origin, created_at FROM dictionary_entries WHERE origin='web_ui' ORDER BY id DESC LIMIT 3;` plus `dictionary_translations` and `dialect_corpus` checks — proving records persisted with FK & CHECK integrity. | Requirement 2: MySQL central repository |
| **2:15 – 3:00** | Power BI Desktop (**Home ➔ Refresh**) | Click **Refresh** live! Watch `[Total Dictionary Entries]`, `[Total Translation Links]`, `[Web UI Corpus Additions]`, and `[Pending Wiki Queue]` update from the Mac's MySQL in real time. | Live Web UI ➔ MySQL ➔ Power BI loop |
| **3:00 – 4:15** | Transform Data, Model, DAX | Open **Transform data** (Staging vs Dim/Fact groups, renamed *Applied Steps*, Column Quality 0% Error, Merge, Fuzzy Merge, Remove Duplicates, PII removal). Switch to **Model view** (4-dim / 4-fact Star Schema, `DimSourceLanguage`, inactive `USERELATIONSHIP` links) and highlight `_Measures` + `DimDate`. | ETL (20 pts), Model (10 pts), DAX (20 pts) |
| **4:15 – 5:00** | Report View (Pages 1–4) | Tour the 16 visuals using the **Page Navigator**: hover a bar for the **Language Snapshot tooltip**, **right-click Cebuano ➔ Drill-through** to *Language Deep-Dive*, toggle the Page 4 **Backlog / Throughput bookmark**, adjust `Link Coverage Target %` slider, and click **Reset All Filters**. | Design & Visuals (40 pts), Interactivity (20 pts) |

---

## 4. Cleanup Before Final Repository Submission

Before zipping or pushing the final repository:
1. Ensure `admin/` and `backend/` (old Capstone reference snapshot) are removed or gitignored so no legacy `.env` or `gcp-key.json` leaks.
2. Export static high-resolution PNG screenshots of all 4 report pages into `powerbi/screenshots/` in case the panel asks for documentation alongside `DialectGo_BI.pbix`.
3. Confirm `.env.example` exists in `api/` and `web/` while real `.env` and `database/04_capstone_seed.sql` (containing user PII) are excluded by `.gitignore`.
