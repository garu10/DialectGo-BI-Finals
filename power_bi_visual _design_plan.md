# DialectGo Power BI Visual Design Plan
**Elective 4 – BI Final Project · Presentation: December 12, 10:00 AM**
Data source: local MySQL `dialectgo_bi` (real Supabase export, 31,621 rows). Every number below comes from profiling that data.

---

## 1. What the Data Says (Profiling Summary)

These findings drive every visual. Each one is a decision DialectGo admins can act on.

| # | Finding (real data) | Why it matters / decision |
|---|---|---|
| F1 | Translations grew from **111 (Apr) → 1,650 (Sep)**, then fell to **243 (Nov)**. Monthly active translators went from **47 → 5 (−89%)**. | **Retention problem.** The September spike (launch/class demo) did not stick. Admins need a re-engagement plan. |
| F2 | **36% of all translations (1,209) come from admin accounts**, plus 590 from guests. | Internal testing inflates usage KPIs. Every page needs an **"Exclude Internal Traffic"** toggle. |
| F3 | **67% of translations target Cebuano** (EN→CEB alone = 1,642, i.e. 48%), but only **26% of the dialect corpus is Cebuano-family** (332 of 1,289 rows). 74% of the corpus is Tagalog-family. | **Dataset gap:** demand vs. supply ratio for Cebuano is ≈ **2.6×**. This tells you where corpus building should go next. |
| F4 | Only **1,914 unique source texts out of 3,390** translations, so **44% are repeat requests** (e.g. "hello" 41×, "magandang umaga" 38×). | **Cost/performance:** a translation cache would cut Gemini/Colab calls by up to 44%. |
| F5 | **61% of inputs are 1–3 words**; text = 94%, document = 137, audio = 56, image = **1**. | People use the translator like a dictionary. Image/OCR is almost unused, so either promote it or drop it from the roadmap. |
| F6 | Load peaks at **06:00–07:00** and **13:00–14:00**; lowest at **19:00–21:00**. | Schedule Colab/ngrok GPU restarts and deployments for 19:00–21:00. |
| F7 | Only **42 feedback ratings for 3,390 translations (1.2% coverage)**. 85.7% are positive; the Cebuano target has **11.8% negative**. | The quality signal is too thin. Prompt for feedback more often in the UI. |
| F8 | **76 of 130 distinct searches (58%) return no dictionary match.** | These **zero-result searches are a ready-made backlog** of new dictionary entries. |
| F9 | Dictionary: **8,829 entries split exactly 2,943 per language**, 17,658 translation links. **Audio coverage is 0%**. **1,630 duplicate term groups**. POS labels mix English and Filipino (`pangngalan`, `pandiwa`, `pang-uri`). | Pronunciation audio is the biggest content gap. Duplicate terms need review. POS needs ETL normalization. |
| F10 | Users: 93 profiles (71 user / 18 guest / 4 admin), **18 disabled (19%)**. **56% have no province.** Data is messy (`Batangas` vs `Batangas `, `Tanauan` vs `Tanauan City`). **44% never translated.** Average streak is 0.45 (max 7). | Profile completeness and activation are weak. This also gives good material for the ETL demo (Trim and standardizing values). |
| F11 | Wiki: **11 submissions, all pending at export** (0 verified). 26 upvotes. 15 of 20 recommended translations are pending (75%). | **Moderation backlog.** Admins are the bottleneck, not contributors. |
| F12 | Corpus `sentiment_score` ranges **−0.7 to 15**. Profanity averages **15.0** and Happy averages **3.3**. | The column behaves like **emotional intensity**, not positive/negative polarity. Relabel it and bin it instead of averaging blindly. |

> [!WARNING]
> **Data caveats to respect:**
> - `dictionary_entries.created_at` does not exist in Supabase. In MySQL it is just the **import timestamp**, so never trend the dictionary over time.
> - `dialect_corpus` has no `region` or `language_id`, so we derive a **Language Family** column in ETL.
> - Wiki `downvotes` were not exported, so use `submission_votes`.

---

## 2. Consistent Layout Template (Every Page)

The report uses the **same 1280 × 720 grid and the same DialectGo Admin palette** (taken from `admin/src/index.css`). Embedded inside the Admin UI, it looks like a native page.

```text
┌────────────────────────────────────────────────────────────────────────────┐ y=0
│ [Logo] Page Title + subtitle        [Overview][Users][Dictionary][Trans]… │ HEADER (72px)
├────────────────────────────────────────────────────────────────────────────┤ y=72
│ Slicers: [Date Range] [Language] [User Role] [☐ Exclude Internal] [Reset] │ FILTER BAR (48px)
├──────────────┬──────────────┬──────────────┬──────────────────────────────┤ y=128
│  KPI Card 1  │  KPI Card 2  │  KPI Card 3  │  KPI Card 4                  │ KPI ROW (104px)
├──────────────┴──────────────┴──────┬───────┴──────────────────────────────┤ y=240
│  PRIMARY CHART (≈60% width)        │  SECONDARY CHART (≈40% width)        │ MAIN ROW (240px)
├────────────────────────────────────┼──────────────────────────────────────┤ y=488
│  DETAIL CHART                      │  ACTION TABLE + 💡 Insight text box  │ DETAIL ROW (216px)
└────────────────────────────────────┴──────────────────────────────────────┘ y=704
```

| Token | Value (matches Admin UI) |
|---|---|
| Canvas | `#F8F6F2` (`--bg-primary`) |
| Card background / border / radius | `#FFFFFF` / `#E8DAC0` / 12px |
| Primary accent (main series) | `#F4B400` (`--accent-dark`) · light `#FFD54F` |
| Text / headings | `#421C00` / `#2C1200` |
| Semantic colors | Success `#16A34A` · Danger `#DC2626` · Warning `#D97706` · Info `#2563EB` |
| Fonts | Segoe UI: titles 12pt Semibold, labels 10pt, KPI callout 26pt |

**Rules applied to every page:**
- Every visual title is a **question** (e.g. "Where is translation demand not met by the corpus?").
- Every KPI card shows a **comparison** (vs. previous month or vs. target) with green/red conditional color.
- The bottom-right slot always holds an **action table** or a **💡 Insight** text box: one sentence on what the admin should do.
- The page order matches the **Admin sidebar** (Dashboard → Users → Dictionary → Translations → Wiki).

Load the updated theme: **View ➔ Themes ➔ Browse for themes ➔** [DialectGo_Theme.json](file:///Users/ralphalcantara/.gemini/antigravity/brain/06e3f78c-b4bd-4d0c-992a-67bc1939319a/scratch/DialectGo_Theme.json).

---

## 3. Report Pages & Visuals (34 Total, 16-Visual Core Path)

★ = **core visual**. Build these first; the 16 core visuals alone satisfy the "more than 10 relevant visuals" rubric line. Add the rest as time allows.

### Page 1 — Executive Overview (mirrors Admin "Dashboard")
*Question for admins: "Is DialectGo growing, and where should we invest next?"*

| # | Visual | Fields | Insight it shows | Decision it supports |
|---|---|---|---|---|
| 1 ★ | KPI Card | `[Total Translations]` + `[Translations MoM Growth %]` | 3,390 total; Nov −26% MoM | Spot growth or decline at a glance |
| 2 ★ | KPI Card | `[Monthly Active Users]` | 47 → 5 | Retention alarm (F1) |
| 3 ★ | KPI Card | `[Positive Feedback Rate %]` vs target 85% | 85.7% | Quality health check |
| 4 ★ | KPI Card | `[Pending Moderation Queue]` | 26 items (11 wiki + 15 recommended) | Admin workload |
| 5 ★ | Line + Clustered Column (combo) | X: `DimDate[Year-Month]` · Columns: `[Total Translations]` · Line: `[Monthly Active Users]` | September spike, then collapse | Plan re-engagement campaigns |
| 6 ★ | Clustered Bar | Y: `languages[name]` · X: `[Target Demand Share %]` vs `[Corpus Share %]` | Cebuano 67% demand vs 26% corpus | **Prioritize the Cebuano dataset** (F3) |
| 7 | Card + text box | `[Internal Traffic %]` + 💡 insight | 36% of usage is internal | Report clean (external-only) KPIs |

### Page 2 — Users & Engagement (mirrors Admin "Users")
*Question: "Who uses DialectGo, and are they sticking around?"*

| # | Visual | Fields | Insight | Decision |
|---|---|---|---|---|
| 8 | KPI strip (4 cards) | `[Total Users]` · `[Activation Rate %]` · `[Avg Streak]` · `[Disabled Users %]` | 93 users · 56% activated · 0.45 streak · 19% disabled | Track onboarding health |
| 9 ★ | Stacked Column | X: `DimDate[Year-Month]` · Y: `[New Signups]` · Legend: `profiles[role]` | 52 signups in Sep, mostly users/guests | Time campaigns to academic calendars |
| 10 ★ | Funnel | Stages: Registered → Translated ≥1 → Saved/Searched → Gave Feedback → Contributed to Wiki | Biggest drop: Registered → Translated (44% never translate) | Improve the first-run experience |
| 11 | Bar | Y: `profiles[Province (Clean)]` / `[City (Clean)]` · X: `[Total Users]` | Batangas dominates; 56% unspecified | Regional outreach; require location on signup |
| 12 | Donut | Legend: `profiles[Age Band]` | 2004–2006 births (college students) dominate | Target content and marketing at students |
| 13 | Table (data bars) | `profiles[Full Name]`, `role`, `[Total Translations]`, `[User Feedback Given]`, `streak_count`, `last_active_at` | Power users vs. dormant users | Recognize champions; re-engage dormant users |

### Page 3 — Dictionary & Lexicon (mirrors Admin "Dictionary")
*Question: "Is the dictionary complete, clean, and covering what users search for?"*

| # | Visual | Fields | Insight | Decision |
|---|---|---|---|---|
| 14 | KPI strip (4 cards) | `[Total Dictionary Entries]` · `[Translation Links]` · `[Audio Coverage %]` · `[Duplicate Term Groups]` | 8,829 · 17,658 · **0%** · 1,630 | Content quality scorecard |
| 15 ★ | Treemap | Group: `dictionary_entries[POS (Unified)]` · Values: `[Total Dictionary Entries]` | Noun 3,306 · Verb 2,593 · Adjective 1,964 (after merging Filipino labels) | Balance word classes for learners |
| 16 ★ | Table (action list) | `search_history[Search Term (Clean)]`, `[Search Count]`, filtered to `[Has Dictionary Match] = FALSE` | 58% of searches miss: **ready-made backlog** | **Add these words next** (F8) |
| 17 | Gauge | `[Search Hit Rate %]`, target 80% | 42% hit rate | Measure dictionary coverage |
| 18 | Clustered Bar | Y: `languages[name]` · X: `[Audio Coverage %]`, `[Duplicate Rate %]` | 0% audio in all three languages | Fund pronunciation recording |
| 19 | Bar | Top 10 `dictionary_entries[word_term]` by `[Times Saved]` | "Abandon" 5×, "Abante" 3× | Feature popular words (word of the day) |

### Page 4 — Translations & AI Quality (mirrors Admin "Translations")
*Question: "How is the translator used, and where is AI quality weakest?"*

| # | Visual | Fields | Insight | Decision |
|---|---|---|---|---|
| 20 | KPI strip (4 cards) | `[Total Translations]` · `[Repeat Request Rate %]` · `[Feedback Coverage %]` · `[Negative / Hallucination Rate %]` | 3,390 · 44% · 1.2% · 14.3% | Cost and quality scorecard |
| 21 ★ | Matrix heatmap | Rows: `Source Language` · Columns: `languages[name]` (target) · Values: `[Total Translations]` (background color scale) | EN→CEB = 1,642 (48%) | Tune prompts/models for the top pairs |
| 22 ★ | Matrix heatmap | Rows: `DimDate[Day of Week]` · Columns: `translation_history[Hour of Day]` · Values: `[Total Translations]` | Peaks 06–07 & 13–14; quiet 19–21 | Schedule GPU/Colab maintenance windows (F6) |
| 23 | Donut | Legend: `translation_history[source_type]` | Text 94% · Image 1 | Promote or drop the OCR feature (F5) |
| 24 | Column | X: `[Translation Length Bucket]` · Y: `[Total Translations]` | 61% short (1–3 words) | Surface dictionary results inside the translator |
| 25 ★ | 100% Stacked Bar | Y: `languages[name]` (target) · X: `[Total Feedback Count]` · Legend: `user_feedback[Feedback Label]` | Cebuano 11.8% negative | Expand the Cebuano corpus; review prompts |
| 26 ★ | Table (action list) | Negatively rated translations: `source_text`, `translated_text`, target language, `feedback_comment`, `Created Date` | Concrete failure cases | Add corrections to the corpus |
| 27 | Bar | Top 10 `[Source Text (Clean)]` by `[Total Translations]` | "hello" 41×, plus repeated test/profanity strings | Seed the cache; add a profanity filter (F4) |

### Page 5 — Wiki & Community Moderation (mirrors Admin "Wiki" + "Notifications")
*Question: "Is the community contributing, and are admins keeping up?"*

| # | Visual | Fields | Insight | Decision |
|---|---|---|---|---|
| 28 | KPI strip (4 cards) | `[Total Wiki Submissions]` · `[Wiki Verification Rate %]` · `[Avg Days Pending]` · `[Translation Approval Rate %]` | 11 · 0% · days pending · 15% | Moderation SLA tracking |
| 29 ★ | Stacked Column | X: `dialect_submissions[category]` · Y: `[Total Wiki Submissions]` · Legend: `status` | Slang & Idiom lead; all pending | Clear the backlog by category (F11) |
| 30 | Funnel | `user_recommended_translations[status]`: Pending → Approved → Rejected | 75% still pending | Assign reviewers |
| 31 ★ | Table (data bars) | `dialect_submissions[source_term]`, `region`, `upvotes`, `views`, `[Days Pending]`, sorted by upvotes | "Padayon" 5 upvotes; "bahog kag ilok" 27 views | **Verify the most-upvoted items first** |
| 32 | Clustered Column | X: `notifications[type]` · Y: `[Notifications Sent]` · Legend: Read/Unread | Upvotes 57 · comments 18; read rate | Measure how well notifications drive engagement |

### Page 6 — Corpus & Dataset Health (supports AI dataset creation)
*Question: "Which dialect data should we build next?"*

| # | Visual | Fields | Insight | Decision |
|---|---|---|---|---|
| 33 ★ | Bar (colored by family) | Y: `dialect_corpus[Dialect (Clean)]` · X: `[Corpus Rows]` · Legend: `[Language Family]` | General Tagalog 642 · Batangueño 282 · Cebuano-family 332 total | See dialect coverage |
| 34 ★ | Table: **Dataset Gap Priority** | `languages[name]`, `[Target Demand Share %]`, `[Corpus Share %]`, `[Demand–Supply Gap Index]` (icons), `[Negative / Hallucination Rate %]`, `[Zero-Result Searches]` | Cebuano gap ≈ 2.6× (highest) | **Ranked dataset roadmap** |
| — | Treemap | `context_tag` × `[Corpus Rows]` | Family 244 · Household 239 · Food 130 | Fill thin domains (School, Work) |
| — | Column (binned) | `[Intensity Band]` × `[Corpus Rows]` (+ avg by `context_tag`) | Profanity 15.0 vs Happy 3.3 | Fix the sentiment scale; relabel as intensity (F12) |

*(The last two rows are optional extras. They are not counted in the 34.)*

### Hidden Interaction Pages
- **Drill-through: "Language Deep-Dive"**. Drill field: `languages[name]`. Contents: 4 KPIs (translations, feedback %, dictionary entries, corpus rows), the top failed translations, top zero-result searches, and the wiki items for that language. Reached by right-clicking any bar on Pages 1, 3, 4, or 6.
- **Drill-through: "User Profile"**. Drill field: `profiles[Full Name]`. Shows that user's translations, feedback, and wiki contributions (from the Page 2 table).
- **Tooltip page: "Language Snapshot"**. Shows `[Total Translations]`, `[Positive Feedback Rate %]`, `[Avg Source Word Count]`, and `[Demand–Supply Gap Index]`. Attach it to visuals 6, 21, 25, and 33.

---

## 4. Additional ETL (Power Query) for These Visuals

These steps add to the earlier automation kit. Each one is also a **visible ETL step for the 20-point rubric line**.

| Table | Step | Purpose |
|---|---|---|
| `dictionary_entries` | **Conditional Column `POS (Unified)`**: pangngalan→noun, pandiwa→verb, pang-uri→adjective, then lowercase | Fixes mixed-language POS labels (F9) |
| `dictionary_entries` | Add `Term Key` = lowercase(trim(word_term)) & language_id → **Group By** count → **Merge** back → `Is Duplicate` flag | Duplicate detection |
| `profiles` | **Trim**, then **Replace Values** (`Tanauan City`→`Tanauan`, `Santo Tomas`/`Sto Tomas`→`Sto. Tomas`) → `Province (Clean)`, `City (Clean)` | Standardizes messy user input (F10) |
| `profiles` | `Age Band` from `birth_date` (≤17, 18–22, 23–30, 31+, Unspecified) · `Is Internal` = role = "admin" | Demographics + internal-traffic filter |
| `translation_history` | **Merge** with `profiles` → expand `role` → `Is Internal Traffic` | Lets one slicer exclude admin tests (F2) |
| `translation_history` | `Source Text (Clean)` = lowercase(trim(clean)) · `Source Language` via **Merge** with `languages` on `source_language_id` | Repeat-request analysis + language-pair matrix |
| `search_history` | **Merge** `Search Term (Clean)` with the distinct lowercase dictionary terms (Left Outer) → `Has Dictionary Match` (true/false) | Zero-result search backlog (F8) |
| `dialect_corpus` | Conditional Column `Language Family` (Tagalog / General Tagalog / Batangueño → Tagalog · Cebuano / General Cebuano / Boholano → Cebuano) → **Merge** with `languages` to get `language_id` | Lets the corpus relate to `languages` for gap analysis (F3) |
| `dialect_corpus` | `Dialect (Clean)` (merge "Cebuano" into "General Cebuano" and "Tagalog" into "General Tagalog") · `Intensity Band` bins (<0, 0–1, 1–5, 5–10, >10) | Fixes the label and scale problems (F12) |
| `dialect_submissions` | Same `Language Family` → `language_id` mapping from `region` | Wiki per language |
| **New queries** | Load `user_saved_words`, `notifications`, `submission_votes` | Visuals 19, 32, plus engagement measures |
| `Approved_Community_Contributions` | Replace the `target_language` text column with a **Merge** on `languages` (`target_language_id`); that text column is empty in the export | Fixes the earlier append so it produces correct values |

---

## 5. Data Model (Star Schema)

```mermaid
erDiagram
    DimDate ||--o{ translation_history : "Created Date"
    DimDate ||--o{ dialect_submissions : "Created Date"
    DimDate ||--o{ user_recommended_translations : "Created Date"
    DimDate ||--o{ search_history : "Created Date"
    DimDate |o..o{ profiles : "Created Date (inactive)"
    languages ||--o{ translation_history : "target (active) / source (inactive)"
    languages ||--o{ dictionary_entries : language_id
    languages ||--o{ dialect_corpus : "language_id (derived)"
    languages ||--o{ dialect_submissions : "language_id (derived)"
    profiles ||--o{ translation_history : user_id
    profiles ||--o{ dialect_submissions : user_id
    profiles ||--o{ user_recommended_translations : user_id
    profiles ||--o{ search_history : user_id
    translation_history ||--o| user_feedback : translation_id
    dictionary_entries ||--o{ user_saved_words : dictionary_id
    dialect_submissions ||--o{ submission_votes : submission_id
```

- Keep `DimDate → profiles` **inactive**; otherwise there are two filter paths to `translation_history`. Use it only through `USERELATIONSHIP` in `[New Signups]`.
- Set the cross-filter direction to **single** everywhere, and hide all `*_id` columns.
- Delete any relationship Power BI auto-created that conflicts with the diagram above (**Model view ➔ Manage relationships**).

---

## 6. DAX Measure Catalog

These are new measures. The 15 measures already in `_Measures` stay as they are. Paste each one with **Modeling ➔ New measure** while `_Measures` is selected.

```DAX
-- Users & engagement
Total Users = COUNTROWS(profiles)
Monthly Active Users = DISTINCTCOUNT(translation_history[user_id])
Activation Rate % = DIVIDE(CALCULATE(DISTINCTCOUNT(translation_history[user_id]), ALL(DimDate)), [Total Users])
New Signups = CALCULATE(COUNTROWS(profiles), USERELATIONSHIP(profiles[Created Date], DimDate[Date]))
Avg Streak = AVERAGE(profiles[streak_count])
Disabled Users % = DIVIDE(CALCULATE([Total Users], profiles[is_disabled] = TRUE()), [Total Users])
Internal Traffic % = DIVIDE(CALCULATE([Total Translations], translation_history[Is Internal Traffic] = TRUE()), [Total Translations])

-- Translation performance
Unique Source Texts = DISTINCTCOUNT(translation_history[Source Text (Clean)])
Repeat Request Rate % = 1 - DIVIDE([Unique Source Texts], [Total Translations])
Feedback Coverage % = DIVIDE([Total Feedback Count], [Total Translations])
Target Demand Share % = DIVIDE([Total Translations], CALCULATE([Total Translations], ALL(languages)))

-- Dictionary & search
Translation Links = COUNTROWS(dictionary_translations)
Audio Coverage % = DIVIDE(CALCULATE([Total Dictionary Entries], NOT ISBLANK(dictionary_entries[audio_url])), [Total Dictionary Entries])
Duplicate Term Groups = CALCULATE(DISTINCTCOUNT(dictionary_entries[Term Key]), dictionary_entries[Is Duplicate] = TRUE())
Duplicate Rate % = DIVIDE(CALCULATE([Total Dictionary Entries], dictionary_entries[Is Duplicate] = TRUE()), [Total Dictionary Entries])
Times Saved = COUNTROWS(user_saved_words)
Search Count = COUNTROWS(search_history)
Zero-Result Searches = CALCULATE([Search Count], search_history[Has Dictionary Match] = FALSE())
Search Hit Rate % = 1 - DIVIDE([Zero-Result Searches], [Search Count])

-- Wiki & moderation
Avg Days Pending = AVERAGEX(FILTER(dialect_submissions, dialect_submissions[status] = "pending"), DATEDIFF(dialect_submissions[created_at], NOW(), DAY))
Total Upvotes = SUM(dialect_submissions[upvotes])
Total Views = SUM(dialect_submissions[views])
Notifications Sent = COUNTROWS(notifications)
Notification Read Rate % = DIVIDE(CALCULATE([Notifications Sent], notifications[is_read] = 1), [Notifications Sent])

-- Corpus & dataset gap
Corpus Rows = COUNTROWS(dialect_corpus)
Validated Corpus % = DIVIDE(CALCULATE([Corpus Rows], dialect_corpus[status] = "validated"), [Corpus Rows])
Corpus Share % = DIVIDE([Corpus Rows], CALCULATE([Corpus Rows], ALL(languages)))
Demand–Supply Gap Index = DIVIDE([Target Demand Share %], [Corpus Share %])   -- > 1 means under-supplied
```

**Format strings:** every `%` measure uses `0.0%`. `Gap Index` uses `0.00"×"` with a conditional icon set (🔴 above 1.5, 🟡 1.0–1.5, 🟢 below 1.0).

---

## 7. Interactive Features (20 Points)

| Feature | Implementation | Pages |
|---|---|---|
| **Synced slicers** | `DimDate[Date]` (between), `languages[name]`, `profiles[role]`, `Is Internal Traffic` toggle. **View ➔ Sync slicers** | All 6 |
| **Page navigator** | **Insert ➔ Buttons ➔ Navigator ➔ Page navigator** in the header. Styled like the Admin sidebar: active page `#FFD54F`, text `#421C00` | All 6 |
| **Drill-through** | "Language Deep-Dive" (`languages[name]`) and "User Profile" (`profiles[Full Name]`), each with the auto Back button | From 1, 2, 3, 4, 6 |
| **Report-page tooltip** | "Language Snapshot" (Page size: Tooltip; Allow use as tooltip) | Visuals 6, 21, 25, 33 |
| **Bookmarks** | "Reset All Filters" (Reset button in the filter bar) · "Show Chart / Show Table" toggle on visual 21 via the Selection pane | All / Page 4 |
| **Edit interactions** | KPI cards are set to **Filter**, not Highlight. The treemap cross-filters the action tables | 3, 4 |
| **What-if parameter** | `Quality Target %` (0.70–0.95, default 0.85) feeding the Gauge target and KPI card colors | 1, 4 |
| **Conditional formatting** | Heatmap background scales, data bars in tables, red/green KPI deltas, Gap Index icons | All |

---

## 8. DialectGo Admin Web UI Integration

The **Power BI tab** already exists ([PowerBIReport.jsx](file:///Users/ralphalcantara/School_Works/Third_Year/DialectGo/admin/src/pages/PowerBIReport.jsx), embed URL in [admin/.env](file:///Users/ralphalcantara/School_Works/Third_Year/DialectGo/admin/.env)). Planned refinements:

1. **Clean embed URL:** append `&navContentPaneEnabled=false&filterPaneEnabled=false`. Power BI's own page tabs and filter pane are hidden, and the in-report navigator buttons handle navigation.
2. **Optional per-module deep links:** each Admin page (Users, Dictionary, Translations, Wiki) can add an "Open in Power BI" button that loads its matching report page using `&pageName=<ReportSectionId>`. The ID comes from the page's URL in Power BI Service. This keeps the layout consistent between the web Admin pages and the report pages.
3. **Same visual language:** the theme above uses the Admin CSS variables, so the embedded report blends in.

**Requirement-to-demo flow (Dec 12):**

```mermaid
flowchart LR
    A["DialectGo Admin<br/>Add or Edit Dictionary / Wiki"] -->|"INSERT / UPDATE"| B[("Local MySQL<br/>dialectgo_bi")]
    B -->|"MySQL connector"| C["Power BI Desktop<br/>Home ➔ Refresh"]
    C -->|"KPIs and visuals update live"| D["Show 6 pages + drill-through + tooltip"]
    C -->|"Publish ➔ Replace"| E["Power BI Service"]
    E -->|"reportEmbed iframe"| F["Admin ➔ Power BI tab"]
```

> [!IMPORTANT]
> The **live refresh demo must run in Power BI Desktop**: the local MySQL database is reachable from the UTM VM, but Power BI Service has no gateway to it. The embedded report in the Admin UI shows the **last published snapshot**. Re-publish (**Publish ➔ Replace**) right before the presentation.

---

## 9. Build Order (Suggested Timeline Before Dec 12)

| Day | Tasks |
|---|---|
| Dec 6 | ETL additions (Section 4) → relationships (Section 5) → new measures (Section 6) |
| Dec 7 | Apply the theme + build the page template once (header, filter bar, 4 KPI slots), then **duplicate the page 6×** so the layout stays identical |
| Dec 8–9 | Build the 16 core ★ visuals (Pages 1, 4, 6 first: they hold the strongest insights) |
| Dec 10 | Remaining visuals, drill-through/tooltip pages, bookmarks, sync slicers |
| Dec 11 | Publish ➔ Replace, verify the Admin Power BI tab, rehearse the live CRUD → Refresh demo |
