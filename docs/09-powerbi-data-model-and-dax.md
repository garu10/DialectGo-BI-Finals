# 09 — Power BI Data Model & DAX Calculations

**Rubric targets:** Data Model & Relationships (**10 pts**) + Measures & Calculations (**20 pts**).

---

## 1. Star Schema (4 Dimensions · 4 Facts)

```mermaid
erDiagram
    DimDate ||--o{ FactWiki : "Date -> Submitted Date (Active)"
    DimDate |o..o{ FactWiki : "Date -> Reviewed Date (Inactive)"
    DimDate |o..o{ DimUser : "Date -> Signup Date (Inactive)"
    DimDate |o..o{ FactDictionary : "Date -> Created Date (Inactive)"
    DimDate |o..o{ FactCorpus : "Date -> Created Date (Inactive)"

    DimLanguage ||--o{ FactDictionary : "Language ID -> language_id"
    DimLanguage ||--o{ FactDictTranslation : "Language ID -> target_language_id"
    DimLanguage ||--o{ FactCorpus : "Language ID -> Language ID"
    DimLanguage ||--o{ FactWiki : "Language ID -> Language ID"

    DimSourceLanguage ||--o{ FactDictTranslation : "Source Language ID -> source_language_id"

    DimUser ||--o{ FactWiki : "User ID -> user_id"
```

- Keep **Single cross-filter direction** (`1` dimension filters `*` fact) on every relationship.
- Delete any auto-created relationship between `DimDate` and `DimUser` that is active (keep it **inactive** to avoid ambiguous paths).
- Hide all `*_id` / `* ID` columns in Report view; mark `DimDate` as the **Date table** (`[Date]`).

---

## 2. `DimDate` & Calculated Columns

### `DimDate` (`Modeling ➔ New table`)
```DAX
DimDate =
VAR MinDate = DATE(2026, 1, 1)
VAR MaxDate = MAX(TODAY(), MAX(FactWiki[Submitted Date]))
RETURN
ADDCOLUMNS(
    CALENDAR(MinDate, DATE(YEAR(MaxDate), 12, 31)),
    "Year", YEAR([Date]),
    "Quarter", "Q" & FORMAT([Date], "Q"),
    "Month Number", MONTH([Date]),
    "Month Name", FORMAT([Date], "MMM"),
    "Year-Month", FORMAT([Date], "YYYY-MM"),
    "YearMonthSort", YEAR([Date]) * 100 + MONTH([Date])
)
```
*(Sort `Month Name` by `Month Number` and `Year-Month` by `YearMonthSort`.)*

### Calculated Columns (6)
```DAX
-- FactDictionary
Link Status Label = IF(FactDictionary[Has Translation Link], "Linked Pair", "Unlinked Entry")

-- FactCorpus
Intensity Band Sort =
SWITCH(FactCorpus[Intensity Band], "Neutral (0)", 1, "Low (1–4)", 2, "Medium (5–9)", 3, 4)

Language Family =
SWITCH(
    FactCorpus[dialect],
    "General Cebuano", "Cebuano",
    "Boholano", "Cebuano",
    "English", "English",
    "Tagalog"
)

-- FactWiki
Aging Bucket Sort =
SWITCH(FactWiki[Aging Bucket], "0–2 days", 1, "3–7 days", 2, "8–30 days", 3, "30+ days", 4, 5)

SLA Status =
IF(
    FactWiki[status] = "pending",
    IF(FactWiki[Age Days (at refresh)] > 2, "Overdue (>48h)", "Within SLA"),
    IF(FactWiki[Turnaround Hours] <= 48, "Met SLA", "Breached SLA")
)

-- DimUser
Account Segment = IF(DimUser[Is Internal], "Internal (Admin)", "Community / Guest")
```

### What-If Parameter
Create `Link Coverage Target %` (**Modeling ➔ New parameter ➔ Numeric range**, Decimal, `0.50` to `1.00`, step `0.05`, default `0.80`).

---

## 3. `_Measures` Catalog (35 Measures)

```DAX
-- 01 · Dictionary & Pairs
Total Dictionary Entries = COUNTROWS(FactDictionary)
Complete Dictionary Entries = CALCULATE([Total Dictionary Entries], FactDictionary[Completeness] = "Complete")
Dictionary Completeness % = DIVIDE([Complete Dictionary Entries], [Total Dictionary Entries], 0)
Missing Example Entries = CALCULATE([Total Dictionary Entries], FactDictionary[Has Example] = FALSE())
Duplicate Term Groups = CALCULATE(DISTINCTCOUNT(FactDictionary[Term Key]), FactDictionary[Is Duplicate] = TRUE())
Duplicate Entry Rows = CALCULATE([Total Dictionary Entries], FactDictionary[Is Duplicate] = TRUE())
Duplicate Entry Rate % = DIVIDE([Duplicate Entry Rows], [Total Dictionary Entries], 0)
Total Translation Links = COUNTROWS(FactDictTranslation)
Linked Dictionary Entries = CALCULATE([Total Dictionary Entries], FactDictionary[Has Translation Link] = TRUE())
Unlinked Dictionary Entries = CALCULATE([Total Dictionary Entries], FactDictionary[Has Translation Link] = FALSE())
Dictionary Link Coverage % = DIVIDE([Linked Dictionary Entries], [Total Dictionary Entries], 0)
Dictionary Share % = DIVIDE([Total Dictionary Entries], CALCULATE([Total Dictionary Entries], ALL(DimLanguage)), 0)
Web UI Dictionary Additions = CALCULATE([Total Dictionary Entries], FactDictionary[origin] = "Web UI")
Web UI Pair Additions = CALCULATE([Total Translation Links], FactDictTranslation[origin] = "Web UI")

-- 02 · Dialect Corpus
Total Corpus Rules = COUNTROWS(FactCorpus)
Validated Corpus Rules = CALCULATE([Total Corpus Rules], FactCorpus[status] = "validated")
Validated Corpus % = DIVIDE([Validated Corpus Rules], [Total Corpus Rules], 0)
Corpus Share % = DIVIDE([Total Corpus Rules], CALCULATE([Total Corpus Rules], ALL(DimLanguage)), 0)
Dictionary-to-Corpus Ratio = DIVIDE([Dictionary Share %], [Corpus Share %], 0)
Web UI Corpus Additions = CALCULATE([Total Corpus Rules], FactCorpus[origin] = "Web UI")
Wiki Promoted to Corpus = CALCULATE([Total Corpus Rules], NOT ISBLANK(FactCorpus[promoted_from_submission_id]))

-- 03 · Wiki Moderation & Contributors
Total Wiki Submissions = COUNTROWS(FactWiki)
Pending Wiki Queue = CALCULATE([Total Wiki Submissions], FactWiki[status] = "pending")
Verified Wiki Submissions = CALCULATE([Total Wiki Submissions], FactWiki[status] = "verified")
Rejected Wiki Submissions = CALCULATE([Total Wiki Submissions], FactWiki[status] = "rejected")
Wiki Verification Rate % = DIVIDE([Verified Wiki Submissions], [Verified Wiki Submissions] + [Rejected Wiki Submissions], 0)
Reviews Completed = CALCULATE(COUNTROWS(FactWiki), NOT ISBLANK(FactWiki[Reviewed Date]), USERELATIONSHIP(FactWiki[Reviewed Date], DimDate[Date]))
Avg Pending Age (Days) = CALCULATE(AVERAGE(FactWiki[Age Days (at refresh)]), FactWiki[status] = "pending")
Avg Review Turnaround (Hrs) = CALCULATE(AVERAGE(FactWiki[Turnaround Hours]), NOT ISBLANK(FactWiki[Turnaround Hours]))
Total Wiki Upvotes = SUM(FactWiki[upvotes])
Total Wiki Views = SUM(FactWiki[views])
Web UI Wiki Additions = CALCULATE([Total Wiki Submissions], FactWiki[origin] = "Web UI")

-- 04 · Users & Dynamic Formatting
Total Users = CALCULATE(COUNTROWS(DimUser), DimUser[User ID] <> "ANON")
New Signups = CALCULATE(COUNTROWS(DimUser), DimUser[User ID] <> "ANON", USERELATIONSHIP(DimUser[Signup Date], DimDate[Date]))
Total Web UI Curations = [Web UI Dictionary Additions] + [Web UI Pair Additions] + [Web UI Corpus Additions] + [Web UI Wiki Additions]
Link Coverage Status Color = IF([Dictionary Link Coverage %] >= [Link Coverage Target % Value], "#16A34A", "#DC2626")
Selected Language Title = "Language Deep-Dive: " & SELECTEDVALUE(DimLanguage[Language], "All Languages")
```
