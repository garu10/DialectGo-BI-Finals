# 01 — Project Overview, Scope & Rubric Mapping

**DialectGo BI** is the Elective 4 Business Intelligence final project. It is built from a focused subset of the DialectGo Capstone platform.

| Item | Value |
| :--- | :--- |
| Course | Elective 4 – Business Intelligence (Dr. Melani L. Castillo) |
| Presentation | **December 12, 10:00 AM onwards** |
| Pipeline | **Web UI (data entry) → MySQL (central repository) → Power BI (ETL, model, DAX, dashboards)** |
| Web UI host | **MacBook** (MySQL 8.4 + Express API + React admin) |
| Power BI host | **Windows laptop** (Power BI Desktop + MySQL ODBC driver), connected over the LAN |

---

## 1. Requirements in Plain Terms

| # | Requirement (from the brief) | What DialectGo BI does |
| :--- | :--- | :--- |
| 1 | **Web UI**: data entry layer. Users input, update, and manage records through online forms. All data is stored in MySQL. | A focused **DialectGo BI Admin** (React + Vite) landing straight on **Dictionary** after login, with 3 CRUD modules (**Dictionary + Paired Translations**, **Dialect Corpus**, **Wiki Moderation**) plus the **Power BI** tab. Every form writes to MySQL through a validated Express API. |
| 2 | **MySQL database**: Power BI connects through a connector or ODBC. Data is transformed and cleansed. | Local MySQL `dialectgo_bi` on the Mac, with **6 curated tables** (`languages`, `profiles`, `dictionary_entries`, `dictionary_translations`, `dialect_corpus`, `dialect_submissions`). Power BI on Windows connects through **MySQL Connector/ODBC (64-bit DSN)** with `powerbi_reader`. |
| 3 | **Interactive dashboards**: insights for data-driven decisions. | A **4-page report** plus 2 drill-through pages and a tooltip page, with **16 visuals** (12 core + 4 supporting). Interactions include synced slicers, page navigator, drill-through, drill-down, tooltip page, bookmarks, what-if parameter, and conditional formatting. |

---

## 2. How This Differs from the PharmaDali Reference

The archived [PharmaDali docs](./reference/pharmadali/architecture.md) implement a **pharmacy POS** (Laravel, Vue, FEFO stock, sales transactions). DialectGo BI keeps the same **focused 3-workspace + dashboard** discipline while implementing DialectGo's **language-curation and corpus-building** domain:

| Concern | PharmaDali (reference only) | DialectGo BI (this repo) |
| :--- | :--- | :--- |
| Workspaces | Login → POS, Inventory, Transactions | Login → **Dictionary (+ Paired Translations)**, **Dialect Corpus**, **Wiki Moderation (+ Promote to Corpus)**, **Power BI** |
| Core records | Medicines, batches, sales | Dictionary words & cross-language pairs, colloquial/slang corpus rules, community wiki submissions |
| Key workflow state | Stock quantity / expiry | Moderation status (`pending → verified/rejected`), reviewer stamps, and promotion into `dialect_corpus` |
| Main BI questions | Sales, revenue, expiring stock | Language supply vs. corpus coverage, cross-language dictionary pair gaps, lexicon completeness & duplicates, corpus tone/domain balance, wiki backlog & turnaround |
| Stack | Laravel 12 + Vue 3 + TS | **Reused Capstone stack:** React 19 + Vite 8, Express 5 + `mysql2` |

---

## 3. Scope: 6 Curated Tables

The Capstone database has 18+ tables. Per the project scope, we keep only the **6 tables** directly tied to the Web UI's data-entry/curation forms and their reference dimensions:

| Domain | Tables kept | Role |
| :--- | :--- | :--- |
| Dimensions | `languages`, `profiles` | Seeded language lookup + contributor/creator demographics (used for ETL & contributor attribution; no separate Users/Languages admin CRUD tabs needed). |
| Dictionary & Pairs | `dictionary_entries`, `dictionary_translations` | Core lexicon words and cross-language pairs, managed together on the **Dictionary** page & modal. |
| AI Dialect Corpus | `dialect_corpus` | Curated colloquial/slang canonicalization rules managed on the **Dialect Corpus** CRUD page (and promoted from verified Wiki submissions). |
| Community Wiki | `dialect_submissions` | Community dialect queue moderated on **Wiki Moderation** (CRUD + Verify/Reject + Promote to Corpus). |

Excluded Capstone tables (`translation_history`, `user_feedback`, `user_recommended_translations`, `search_history`, `notifications`, games, sessions, auth logs) are intentionally omitted so the repository stays lean and focused on its Web UI business logic.

---

## 4. Business Questions Answered

| # | Decision-maker question | Report Page |
| :-: | :--- | :--- |
| Q1 | Is dictionary and corpus supply balanced across English, Tagalog, and Cebuano? | Page 1 Executive |
| Q2 | How many records were added or curated live via the Web UI vs. imported? | Page 1 Executive |
| Q3 | Which cross-language dictionary pairs (`EN↔TL↔CEB`) have coverage gaps or unlinked entries? | Page 2 Dictionary |
| Q4 | Is the dictionary complete (definitions, examples, unified POS), and which duplicates need cleanup? | Page 2 Dictionary |
| Q5 | Which regional dialects, context domains, and sentiment categories are under-represented in `dialect_corpus`? | Page 3 Corpus |
| Q6 | Are admins keeping up with Wiki submissions, what is the backlog age, and which top-upvoted items should be verified/promoted next? | Page 4 Wiki & Contributors |

---

## 5. Rubric Mapping (100 Points)

| Criterion | Pts | How we target "Excellent" | Detailed in |
| :--- | :---: | :--- | :--- |
| Data Import & ETL (Power Query) | 20 | Trim/clean, case normalization, Filipino-to-English POS unification, city standardization, duplicate detection (`Group By` + `Merge`), self-join enrichment on `dictionary_translations`, fuzzy region-to-language mapping, sentiment category lookup, and PII removal. | [08-powerbi-tables-and-etl.md](./08-powerbi-tables-and-etl.md) |
| Data Model & Relationships | 10 | Star schema: 4 facts (`FactDictionary`, `FactDictTranslation`, `FactCorpus`, `FactWiki`) and 4 dimensions (`DimDate`, `DimLanguage`, `DimSourceLanguage`, `DimUser`). Single-direction 1:* links, inactive `USERELATIONSHIP` links, marked date table, hidden keys. | [09-powerbi-data-model-and-dax.md](./09-powerbi-data-model-and-dax.md) |
| Measures & Calculations (DAX) | 20 | 35 DAX measures in `_Measures` (`DATEADD`, `USERELATIONSHIP`, `RANKX`, completeness/link coverage, corpus share, turnaround hours, dynamic titles & colors), 6 calculated columns, `DimDate`, and a What-If parameter. | [09-powerbi-data-model-and-dax.md](./09-powerbi-data-model-and-dax.md) |
| Dashboard Design & Visualizations (≥10) | 40 | 16 visuals (12 core + 4 supporting) across 4 consistent DialectGo-themed pages (`#F4B400` / `#421C00`), question titles, and action tables. | [10-visual-design-plan.md](./10-visual-design-plan.md) |
| Interactive Features | 20 | Synced slicers, Page Navigator, 2 Drill-through pages, Custom Tooltip page, Bookmarks (Reset + Toggle), What-If parameter, Edit Interactions, and conditional formatting. | [10-visual-design-plan.md § 6](./10-visual-design-plan.md#6-interactive-features-20-pts) |
