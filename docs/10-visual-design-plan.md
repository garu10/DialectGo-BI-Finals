# 10 — Power BI Visual Design Plan

**Rubric targets:** Dashboard Design & Visualizations (**40 pts**, >10 visuals) + Interactive Features (**20 pts**).

---

## 1. Visual Theme (`powerbi/DialectGo_Theme.json`)

The ready-to-import theme JSON lives at [`powerbi/DialectGo_Theme.json`](../powerbi/DialectGo_Theme.json) and matches DialectGo Admin's White & Gold palette (`#F8F6F2` canvas, `#FFFFFF` cards with `#E8DAC0` borders, `#F4B400` gold accent, `#421C00` espresso text).

---

## 2. Consistent 1280 × 720 Page Template

Build Page 1's header, Page Navigator, filter bar (`DimLanguage[Language]`, `origin`, `DimDate[Date]`, Reset button), and 4-KPI strip first, then **Duplicate Page 3×** so all 4 pages stay aligned.

---

## 3. Report Pages & Visuals (16 Total · 12 ★ Core)

★ = **Core visual** (build these 12 first; already exceeds the >10-visual requirement).

### Page 1 — Executive Lexicon & Supply Overview (4 visuals)
| # | Type | Fields / Measures | Business Question (Title) |
| :-: | :--- | :--- | :--- |
| 1 ★ | **KPI Multi-Card (4)** | `[Total Dictionary Entries]` · `[Total Translation Links]` · `[Total Corpus Rules]` · `[Pending Wiki Queue]` | *What is the current scale of DialectGo's lexicon and moderation backlog?* |
| 2 ★ | **Clustered Bar** | Y: `DimLanguage[Language]` · X: `[Dictionary Share %]`, `[Corpus Share %]` | *Is corpus supply balanced against dictionary coverage across languages?* |
| 3 ★ | **Clustered Column** | X: Origin (`Web UI` vs `Capstone import`) · Y: `[Total Web UI Curations]` vs total rows | *How many records were created or curated through the Web UI?* |
| 4 ★ | **Gauge + Insight Box** | `[Dictionary Link Coverage %]` vs `[Link Coverage Target % Value]` + 💡 Decision Insight | *Are dictionary entries linked across languages at target coverage?* |

### Page 2 — Dictionary & Cross-Language Pairs (5 visuals)
| # | Type | Fields / Measures | Business Question (Title) |
| :-: | :--- | :--- | :--- |
| 5 | **KPI Multi-Card (4)** | `[Total Dictionary Entries]` · `[Dictionary Completeness %]` · `[Duplicate Term Groups]` · `[Unlinked Dictionary Entries]` | *Dictionary quality & pairing scorecard* |
| 6 ★ | **Matrix Heatmap** | Rows: `DimSourceLanguage[Source Language]` · Cols: `DimLanguage[Language]` · Values: `[Total Translation Links]` | *Which cross-language dictionary pairs are well linked vs. sparse?* |
| 7 ★ | **Clustered Bar** | Y: `DimLanguage[Language]` · X: `[Total Dictionary Entries]` · Legend: `FactDictionary[Completeness]` | *Which languages have incomplete definitions or missing examples?* |
| 8 ★ | **Treemap** | Group: `FactDictionary[POS (Unified)]` · Values: `[Total Dictionary Entries]` | *What parts of speech make up the cleaned dictionary?* |
| 9 ★ | **Action Table** | `word_term`, `DimLanguage[Language]`, `POS (Unified)`, `Occurrences`, `Linked Translation Count` (filtered `Is Duplicate = TRUE` or `Has Translation Link = FALSE`) | *Which duplicate or unlinked entries need admin action?* |

### Page 3 — Dialect Corpus & NLP Readiness (4 visuals)
| # | Type | Fields / Measures | Business Question (Title) |
| :-: | :--- | :--- | :--- |
| 10 | **KPI Multi-Card (4)** | `[Total Corpus Rules]` · `[Validated Corpus %]` · `[Wiki Promoted to Corpus]` · `[Web UI Corpus Additions]` | *Dialect Corpus readiness scorecard* |
| 11 ★ | **Clustered Bar** | Y: `FactCorpus[dialect]` · X: `[Total Corpus Rules]` · Legend: `DimLanguage[Language]` | *How is the corpus distributed across regional dialects?* |
| 12 ★ | **Treemap** | Group: `FactCorpus[context_tag]` · Values: `[Total Corpus Rules]` | *Which real-world context domains are strong vs. thin?* |
| 13 | **Column + Action Table** | Column: `FactCorpus[Intensity Band]` × `[Total Corpus Rules]` · Table: `source_text`, `standard_term`, `dialect`, `Sentiment Category`, `weight`, `status` | *How are corpus rules distributed by sentiment category and tone intensity?* |

### Page 4 — Wiki Moderation & Contributors (3 visuals)
| # | Type | Fields / Measures | Business Question (Title) |
| :-: | :--- | :--- | :--- |
| 14 | **KPI Multi-Card (4)** | `[Total Wiki Submissions]` · `[Wiki Verification Rate %]` · `[Avg Pending Age (Days)]` · `[Avg Review Turnaround (Hrs)]` | *Wiki moderation SLA scorecard* |
| 15 ★ | **Stacked Column** | X: `FactWiki[category]` · Y: `[Total Wiki Submissions]` · Legend: `FactWiki[status]` *(Bookmark toggles ↔ Submissions vs `[Reviews Completed]` by Month)* | *Which wiki categories have pending backlogs?* |
| 16 ★ | **Action Table (Data Bars)** | `source_term`, `DimLanguage[Language]`, `DimUser[Full Name]`, `DimUser[Province]`, `upvotes` (data bars), `Age Days (at refresh)`, `status` | *Which high-upvote wiki items should admins verify and promote next?* |

---

## 4. Hidden Interactive Pages (3 Pages)

| Page | Type | Trigger | Contents |
| :--- | :--- | :--- | :--- |
| **Language Deep-Dive** | Drill-through | `DimLanguage[Language]` | Back button, `[Selected Language Title]`, 4 KPIs, unlinked/duplicate words, corpus rules, pending wiki items |
| **Contributor Profile** | Drill-through | `DimUser[Full Name]` | Back button, user Province/City/Age Band, wiki submissions submitted |
| **Language Snapshot** | Report-page Tooltip | *Allow use as tooltip* = On | Mini-cards (`[Total Dictionary Entries]`, `[Dictionary Link Coverage %]`, `[Total Corpus Rules]`, `[Pending Wiki Queue]`) attached to visuals **2, 6, 7, 11** |

---

## 5. Interactive Features (20 pts)

1. **Synced slicers:** `DimLanguage[Language]`, `origin`, `DimDate[Date]` synced across Pages 1–4.
2. **Page Navigator:** Top-right buttons matching the Web UI sidebar.
3. **Drill-through (×2)** & **Drill-down** (`DimDate` Year → Month → Date).
4. **Custom Report-Page Tooltip:** *Language Snapshot*.
5. **Bookmarks (×2):** `Reset All Filters` button + Page 4 `Category Backlog / Review Throughput` toggle.
6. **What-If Parameter:** `Link Coverage Target %` slider driving Visual 4's gauge target and `[Link Coverage Status Color]`.
7. **Edit Interactions & Conditional Formatting:** Treemaps set to **Filter**; heatmaps on Matrix 6 and data bars on Table 16.
