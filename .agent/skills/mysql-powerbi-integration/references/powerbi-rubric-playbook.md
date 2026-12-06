# Power BI Rubric Playbook (100-Point Execution Guide)

Step-by-step Power BI guide mapped directly to Dr. Melani L. Castillo's Elective 4 Final Project rubric (Presentation: December 12, 10:00 AM onwards).

---

## 0. Connecting Power BI Desktop to MySQL (Requirement 2)

> **macOS Note:** Microsoft Power BI Desktop only runs on **Windows**. Pick one topology:
> 1. **Mac + Windows Teammate LAN (Fastest):** Run DialectGo + MySQL on macOS bound to `0.0.0.0:3306`. Connect teammate's Windows laptop on the same Wi-Fi/hotspot using your Mac's LAN IP (`ipconfig getifaddr en0`) as the MySQL Server.
> 2. **Windows VM on Mac:** Parallels Desktop, UTM, or VMware running Windows 11 ARM + Power BI Desktop pointing to the Mac host IP (`3306`).
> 3. **All-in-One Windows Presentation Laptop:** Clone `feat/bi-mysql-final-project` and run MySQL + Node backend + Admin UI + Power BI Desktop on one Windows machine (`127.0.0.1:3306`).

### Method A: MySQL ODBC Driver (Recommended — Most Reliable on Windows)
1. Install **MySQL Connector/ODBC 8.0 or 8.4 (64-bit)** on Windows.
2. Open **ODBC Data Sources (64-bit)** ➔ **System DSN** ➔ **Add...** ➔ choose **MySQL ODBC 8.x Unicode Driver**.
3. Configure DSN:
   - **Data Source Name:** `DialectGo_BI_MySQL`
   - **TCP/IP Server:** `127.0.0.1` (or Mac LAN IP) | **Port:** `3306`
   - **User:** `powerbi_reader` | **Password:** `PowerBI@123`
   - **Database:** `dialectgo_bi`
   - Click **Test** ➔ `Connection Successful` ➔ **OK**.
4. In Power BI Desktop: **Home ➔ Get data ➔ More... ➔ Other ➔ ODBC** ➔ select `DialectGo_BI_MySQL` ➔ select all 9 operational tables (`languages`, `profiles`, `dictionary_entries`, `dialect_submissions`, `dialect_corpus`, `translation_history`, `user_feedback`, `user_recommended_translations`, `search_history`) ➔ click **Transform Data**.

### Method B: Native MySQL Database Connector
1. Install **MySQL Connector/NET 8.0.x** on Windows and restart Power BI Desktop.
2. **Home ➔ Get data ➔ Database ➔ MySQL database** ➔ enter Server (`127.0.0.1:3306` or `<Mac-IP>:3306`) and Database (`dialectgo_bi`) ➔ **Database** auth (`powerbi_reader`) ➔ **Transform Data**.

---

## 1. Data Import & ETL in Power Query (20 Points)

Perform all 6 transformations inside Power Query Editor before clicking **Close & Apply** so the Applied Steps pane clearly proves ETL mastery:

1. **Trim & Clean Whitespace:**
   - User-submitted text fields (`dictionary_entries[word_term]`, `dialect_submissions[source_term]`, `translation_history[source_text]`, `search_history[search_term]`) ➔ **Transform ➔ Format ➔ Trim** then **Clean** to strip stray spaces or line breaks from real user inputs.
2. **Standardize Text Case:**
   - `dictionary_entries[part_of_speech]` and `dialect_corpus[part_of_speech]` ➔ **Transform ➔ Format ➔ lowercase**.
   - `dialect_submissions[region]`, `dialect_submissions[category]`, `profiles[province]`, and `profiles[city]` ➔ **Capitalize Each Word** so regional groupings aggregate cleanly without case splits.
3. **Replace Nulls & Blanks:**
   - `dictionary_entries[example_usage]` & `dialect_submissions[usage_example]` ➔ **Transform ➔ Replace Values**: `null` ➔ `"No example provided"`.
   - `dialect_submissions[sentiment_tag]` ➔ replace `null` ➔ `"Neutral"`.
   - `profiles[province]` / `profiles[city]` ➔ replace `null` ➔ `"Unspecified"`.
   - `user_feedback[comment]` & `user_recommended_translations[rejection_reason]` ➔ replace `null` ➔ `"N/A"`.
4. **Column Removal, Merging, Typing & Time Extraction:**
   - Remove `profiles[password_hash]` (never load credential hashes into Power BI), merge `profiles[first_name]` + `profiles[last_name]` into `Full Name`, and extract `Email Domain` (`Text.AfterDelimiter([email], "@")`).
   - Verify `created_at` columns are **Date/Time**; extract `Created Date` (**Date** type for joining to `DimDate`) and `Hour of Day` (**Whole Number**, `Time.Hour`) on `translation_history`.
   - Convert `profiles[is_disabled]` (`0/1`) to **True/False**, `dialect_corpus[sentiment_score]` / `weight` to **Decimal Number**, and `user_feedback[rating]` to **Whole Number** (with Conditional Column `Feedback Label`: `1` ➔ `"Positive"`, `0` ➔ `"Negative"`).
5. **Remove Duplicates:**
   - On `search_history` (selecting `[user_id, search_term]` after Trim + lowercase) or `dictionary_entries` (selecting `[word_term, language_id]` after Trim + lowercase normalization) ➔ **Home ➔ Remove Rows ➔ Remove Duplicates**.
6. **Merge & Append Queries:**
   - **Merge (Enrichment):** On `translation_history`, Left-Outer Merge `user_feedback` (`id = translation_id`) to attach ratings/comments directly, OR on `dialect_submissions`, Merge aggregated `submission_votes` counts. Also Merge `languages` (`id = target_language_id`) if you want flat language names directly in a table.
   - **Append (Unified Community Pipeline):** Reference `dialect_submissions` (`status = "verified"`) and `user_recommended_translations` (`status = "approved"`), align columns (`source_text`, `translated_text`, `region_or_lang`, `contribution_type`, `status`, `created_date`), and click **Home ➔ Append Queries as New** ➔ name the query **`Approved_Community_Contributions`**.

Verify **0 errors** in every query's column quality bar, then click **Close & Apply**.

---

## 2. Data Model & Relationships (10 Points)

Open **Model view** and arrange a clean **Star / Snowflake Schema**:

```text
               [DimDate] (Date)
             /     |        \      \
            1:*   1:*       1:*    1:*
           v       v         v       v
[dictionary_entries] [dialect_submissions] [translation_history] [user_recommended_translations]
           ^                                   |  ^         ^               ^
           | 1:*                               |  | 1:1/1:* |               |
           +-------+                           |  +---------+               |
                   |                           |            |               |
              [languages] (id) <----1:* (target)+           |               |
                   ^                                        |               |
                   +--- (inactive: source_language_id) -----+               |
                                                            |               |
              [profiles] (id) -------------- 1:* -----------+---------------+
                                                            |
                                                    [user_feedback]
```

**Relationship Rules:**
- **Single cross-filter direction** (`1` dimension filters `*` fact) everywhere to prevent ambiguous filter paths.
- **Dual Language FKs on `translation_history`:**
  - `translation_history[target_language_id] ➔ languages[id]` = **Active**
  - `translation_history[source_language_id] ➔ languages[id]` = **Inactive** (dotted line, used via `USERELATIONSHIP` in DAX).
- Hide technical FK IDs (`*_id`) from Report View after wiring relationships.

---

## 3. Measures & Calculations in DAX (20 Points)

### Calculated Date Table (`Modeling ➔ New table`)
```DAX
DimDate =
ADDCOLUMNS(
    CALENDARAUTO(),
    "Year", YEAR([Date]),
    "Quarter", "Q" & FORMAT([Date], "Q"),
    "Month Number", MONTH([Date]),
    "Month Name", FORMAT([Date], "MMM"),
    "Year-Month", FORMAT([Date], "YYYY-MM"),
    "Day of Week", FORMAT([Date], "ddd")
)
```
Sort `Month Name` by `Month Number`, then right-click `DimDate` ➔ **Mark as date table** (`[Date]`).

### Calculated Columns (`Modeling ➔ New column`)
```DAX
-- On dictionary_entries
Entry Completeness =
IF(
    dictionary_entries[example_usage] <> "No example provided"
        && NOT ISBLANK(dictionary_entries[definition]),
    "Complete",
    "Needs Example"
)

-- On translation_history
Translation Length Bucket =
VAR WordCount = LEN(TRIM(translation_history[source_text])) - LEN(SUBSTITUTE(TRIM(translation_history[source_text]), " ", "")) + 1
RETURN
SWITCH(
    TRUE(),
    WordCount <= 3, "Short (1-3 words)",
    WordCount <= 7, "Medium (4-7 words)",
    "Long (8+ words)"
)
```

### Core DAX Measures (`_Measures` table or on facts)
```DAX
Total Dictionary Entries = COUNTROWS(dictionary_entries)

Total Translations = COUNTROWS(translation_history)

Total Wiki Submissions = COUNTROWS(dialect_submissions)

Verified Wiki Submissions =
CALCULATE([Total Wiki Submissions], dialect_submissions[status] = "verified")

Wiki Verification Rate % =
DIVIDE([Verified Wiki Submissions], [Total Wiki Submissions], 0)

Pending Moderation Queue =
CALCULATE([Total Wiki Submissions], dialect_submissions[status] = "pending")
    + CALCULATE(COUNTROWS(user_recommended_translations), user_recommended_translations[status] = "pending")

Translation Approval Rate % =
DIVIDE(
    CALCULATE(COUNTROWS(user_recommended_translations), user_recommended_translations[status] = "approved"),
    COUNTROWS(user_recommended_translations),
    0
)

Total Feedback Count = COUNTROWS(user_feedback)

Positive Feedback Rate % =
DIVIDE(
    CALCULATE([Total Feedback Count], user_feedback[rating] = 1),
    [Total Feedback Count],
    0
)

Negative / Hallucination Rate % =
DIVIDE(
    CALCULATE([Total Feedback Count], user_feedback[rating] = 0),
    [Total Feedback Count],
    0
)

Translations MoM Growth % =
VAR CurrentMonth = [Total Translations]
VAR PrevMonth = CALCULATE([Total Translations], DATEADD(DimDate[Date], -1, MONTH))
RETURN
DIVIDE(CurrentMonth - PrevMonth, PrevMonth, 0)

Translations by Source Language =
CALCULATE(
    [Total Translations],
    USERELATIONSHIP(translation_history[source_language_id], languages[id])
)

Avg Source Word Count =
AVERAGEX(
    translation_history,
    LEN(TRIM(translation_history[source_text]))
        - LEN(SUBSTITUTE(TRIM(translation_history[source_text]), " ", "")) + 1
)

Avg Corpus Sentiment Score =
AVERAGE(dialect_corpus[sentiment_score])

Top Dialect Bar Color =
VAR CurrentCount = [Total Dictionary Entries]
VAR MaxCount = MAXX(ALLSELECTED(languages[name]), [Total Dictionary Entries])
RETURN
IF(CurrentCount = MaxCount, "#D97706", "#421C00")
```

---

## 4. Dashboard Design & Visualizations — 15 Visuals (40 Points)

Apply DialectGo branding (**View ➔ Themes ➔ Customize current theme**):
- **Primary Accent:** `#D97706` (Warm Amber) | **Secondary:** `#421C00` (Espresso) | **Alert:** `#DC2626` | **Success:** `#16A34A`
- **Canvas Background:** `#FBF8F3` | **Visual Cards:** `#FFFFFF` with subtle border `#E7DEC8` and `10px` rounded corners | **Font:** `Segoe UI` (Titles 13pt Bold, Labels 10pt).

### Page 1: Executive & Lexicon Overview (7 Visuals)
1. **Card 1:** `[Total Dictionary Entries]`
2. **Card 2:** `[Total Translations]`
3. **Card 3:** `[Wiki Verification Rate %]` (formatted as `0.0%`)
4. **Card 4:** `[Positive Feedback Rate %]` (formatted as `0.0%`)
5. **Line / Area Chart:** `[Total Translations]` by `DimDate[Year-Month]` (Trend over time)
6. **Horizontal Bar Chart:** `[Total Dictionary Entries]` by `languages[name]` (use `fx` ➔ Field value ➔ `[Top Dialect Bar Color]` to highlight the #1 dialect)
7. **Donut Chart:** `[Total Wiki Submissions]` by `dialect_submissions[region]` (or `[Total Translations]` by `profiles[province]`, showing regional dialect coverage)

### Page 2: Community Wiki & Moderation Pipeline (4 Visuals)
8. **Stacked Column Chart:** `[Total Wiki Submissions]` by `dialect_submissions[category]` with Legend `dialect_submissions[status]`
9. **Funnel (or Clustered Column) Chart:** Count of `user_recommended_translations` by `status` (Pending / Approved / Rejected)
10. **Treemap:** `[Total Dictionary Entries]` by `dictionary_entries[part_of_speech]`
11. **Matrix / Table with Data Bars:** Top Contributors (`profiles[Full Name]`, `profiles[province]`, `[Total Wiki Submissions]`, `SUM(upvotes)`)

### Page 3: AI Translation Quality & Diagnostics (4 Visuals)
12. **Clustered Bar Chart:** `[Negative / Hallucination Rate %]` by `languages[name]` (identifies dialects needing corpus expansion)
13. **Gauge Visual:** `[Positive Feedback Rate %]` with Target = `0.85` (85% quality SLA)
14. **Clustered Column Chart:** `[Total Translations]` & `[Avg Source Word Count]` by `translation_history[source_type]` (text, voice, image, document)
15. **Actionable Table:** Negatively rated translations (`translation_history[source_text]`, `translated_text`, `languages[name]`, `user_feedback[comment]`, `created_at`) filtered to `rating = 0`

---

## 5. Interactive Features (20 Points)

Implement all five interactive features:
1. **Synced Slicers (View ➔ Sync slicers):** Put `dialect_submissions[region]` (or `profiles[province]`), `languages[name]`, and `DimDate[Year-Month]` slicers in a consistent left/top filter bar and sync them across Pages 1–3.
2. **Left-Rail Page Navigation Buttons:** **Insert ➔ Buttons ➔ Navigator ➔ Page navigator** (styled to match DialectGo Admin's sidebar).
3. **Drill-Through Page (`Dialect Deep-Dive`):**
   - Create a 4th hidden detail page, drag `languages[name]` into **Drill through ➔ Add drill-through fields here**, add a KPI summary + Word List table + Wiki Submissions table for that dialect, and verify Power BI adds the automatic **Back** button.
4. **Custom Report Page Tooltip:**
   - Create a small page (`Page size: Tooltip`), enable **Page information ➔ Allow use as tooltip**, place 3 mini-metrics (`[Total Translations]`, `[Positive Feedback Rate %]`, `[Avg Source Word Count]`), and attach it to Page 1's Bar & Donut charts (**Visual ➔ General ➔ Tooltips ➔ Type: Report page**).
5. **Bookmarks (View ➔ Bookmarks + Selection):**
   - Create a **`Reset All Filters`** bookmark (captures cleared slicers) wired to a "Reset Filters" button in the header.
   - Optionally create **`View: Quality Focus`** vs **`View: Growth Focus`** bookmarks toggling visual visibility.

---

## 6. December 12 Live Presentation Script (5 Minutes)

1. **Web UI ➔ MySQL (`INSERT` / `UPDATE`):** Open DialectGo Admin (`admin@dialectgo.com`), navigate to **Dictionary**, click **+ Add Entry**, select **Cebuano**, enter a new word, and save. Navigate to **Wiki** and verify one `pending` submission.
2. **Show MySQL Central Repository:** Briefly run `SELECT id, word_term, language_id, created_at FROM dictionary_entries ORDER BY id DESC LIMIT 3;` in MySQL Workbench / CLI to prove the record persisted relationally.
3. **Live Power BI Refresh:** Switch to Power BI Desktop and click **Home ➔ Refresh**; point out `[Total Dictionary Entries]` and the Cebuano bar incrementing live (plus the embedded `Power BI` tab inside DialectGo Admin).
4. **Rubric Walkthrough:** Open **Transform data** (show Trim, Case, Nulls, Dedup, Merge, Append), **Model view** (show Star Schema + `USERELATIONSHIP`), **DAX measures**, and demonstrate **Slicers, Custom Tooltip, Drill-through to Cebuano, and Reset Bookmark** across the 15 visuals.

