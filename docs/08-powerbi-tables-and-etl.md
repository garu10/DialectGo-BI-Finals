# 08 — Power BI Tables Configuration & ETL (Power Query)

**Rubric: Data Import & ETL — 20 pts.** Connect to MySQL over ODBC on the Windows laptop ([06-setup-windows-powerbi.md](./06-setup-windows-powerbi.md)) and perform all cleansing inside **Power Query Editor** with descriptively renamed *Applied Steps*.

---

## 1. Query Architecture (6 Source Tables)

Organize the Queries pane into 4 groups:

| Group | Query | Load? | Built from |
| :--- | :--- | :---: | :--- |
| **1 · Staging** | `stg_languages`, `stg_profiles`, `stg_dictionary`, `stg_dict_translations`, `stg_corpus`, `stg_wiki` | ❌ | ODBC tables (Disable Load, *Changed Type* only) |
| **2 · Helpers** | `map_RegionToLanguage`, `map_SentimentCategory` | ❌ | **Enter Data** mapping tables |
| | `q_DictDuplicateKeys`, `q_DictLinkCounts` | ❌ | **Group By** aggregations |
| **3 · Dimensions** | `DimLanguage` | ✅ | `stg_languages` |
| | `DimSourceLanguage` | ✅ | **Reference** of `DimLanguage` (for pair matrix) |
| | `DimUser` | ✅ | `stg_profiles` + appended `"Anonymous"` member (PII removed) |
| **4 · Facts** | `FactDictionary` | ✅ | `stg_dictionary` + POS unification + **Merge** duplicate & link counts |
| | `FactDictTranslation` | ✅ | `stg_dict_translations` **Merge** `stg_dictionary` ×2 (src & tgt langs) |
| | `FactCorpus` | ✅ | `stg_corpus` + dialect family + **Merge** `DimLanguage` + **Merge** `map_SentimentCategory` |
| | `FactWiki` | ✅ | `stg_wiki` + **Fuzzy Merge** `map_RegionToLanguage` + **Merge** reviewer (`DimUser`) + turnaround/age |

---

## 2. Dimension Transformations

### `DimLanguage` & `DimSourceLanguage`
1. Trim `name`, `code`, `region_group`; UPPERCASE `code`; replace `null` `region_group` → `"Unassigned"`.
2. Custom column `Language Label` = `[name] & " (" & [code] & ")"`. Rename `id` → `Language ID`, `name` → `Language`.
3. Right-click `DimLanguage` ➔ **Reference** → name `DimSourceLanguage`, keep & rename columns to `Source Language ID`, `Source Language`, `Source Code`.

### `DimUser`
1. **Remove PII columns** immediately: `email`, `password_hash`, `updated_at`.
2. **Trim & Clean** `first_name`, `last_name`, `province`, `city`; **Capitalize Each Word**.
3. Replace blanks (`""`) → `null`, standardize messy cities (`Tanauan City`→`Tanauan`, `Sto Tomas`→`Sto. Tomas`), replace `null` `province`/`city` → `"Unspecified"`.
4. Add custom columns: `Full Name` (with username fallback), `Age Band` (from `birth_date`: `Under 18`, `18–22`, `23–30`, `31+`, `Unspecified`), `Account Status` (`Active`/`Disabled`), `Is Internal` (`[role] = "admin"`), `Signup Date` (Date Only from `created_at`).
5. **Append** an `"ANON"` row for unattributed/guest submissions; rename `id` → `User ID`, `role` → `Role`, `province` → `Province`, `city` → `City`.

---

## 3. Fact Transformations

### `FactDictionary`
1. Trim & Clean `word_term`, `definition`, `example_usage`.
2. Lowercase `part_of_speech`, replace Filipino labels (`pangngalan`→`noun`, `pandiwa`→`verb`, `pang-uri`→`adjective`, `pang-abay`→`adverb`, `panghalip`→`pronoun`, `pang-ukol`→`preposition`, `pangatnig`→`conjunction`, `padamdam`→`interjection`), replace `null` → `unspecified`, Capitalize Each Word → `POS (Unified)`.
3. Add `Term Key` = `Text.Lower([word_term]) & "|" & Text.From([language_id])`, `Has Definition`, `Has Example`, and `Completeness` (`Complete`, `Missing example`, `Missing definition`, `Missing both`).
4. **Merge** `q_DictDuplicateKeys` (`Group By` `Term Key` → `Occurrences`) → add `Is Duplicate` (`[Occurrences] > 1`).
5. **Merge** `q_DictLinkCounts` (`Group By` `source_entry_id` on `stg_dict_translations` → `Linked Translation Count`) → replace `null` with `0` → add `Has Translation Link` (`> 0`).
6. Replace `origin` (`web_ui`→`Web UI`, `capstone_import`→`Capstone import`), extract `Created Date` (nullable for Capstone rows).

### `FactDictTranslation`
1. **Merge** `stg_dictionary` on `source_entry_id = id` → expand `word_term` (`Source Word`), `language_id` (`source_language_id`).
2. **Merge** `stg_dictionary` on `target_entry_id = id` → expand `word_term` (`Target Word`), `language_id` (`target_language_id`).
3. **Remove Duplicates** on (`source_entry_id`, `target_entry_id`); clean `context_note` (`null` → `"General"`), standardize `origin`.

### `FactCorpus`
1. Trim & Clean `source_text`, `standard_term`, `dialect_translation`, `dialect`.
2. Standardize `dialect` (`Tagalog`→`General Tagalog`, `Cebuano`→`General Cebuano`); unify `part_of_speech` → `POS (Unified)`.
3. Add `Family Code` (`General Tagalog`/`Batangeño`→`TL`, `General Cebuano`/`Boholano`→`CEB`, `English`→`EN`) → **Merge** `DimLanguage` on `code` → coalesce `[language_id]` with derived `Language ID`.
4. Round `sentiment_score` to integer `Score Key` → **Merge** `map_SentimentCategory` (**Enter Data** lookup from `sentiment_categories.json`) → `Sentiment Category` + `Intensity Band` (`Neutral (0)`, `Low (1–4)`, `Medium (5–9)`, `High (10–15)`).
5. Clean `context_tag` (`null`→`"Unspecified"`, Proper Case), standardize `origin`, extract `Created Date`.

### `FactWiki`
1. Trim & Clean `source_term`, `translation`, Proper Case `region` and `category` (`null`→`"Uncategorized"`).
2. **Fuzzy Merge** `region` against `map_RegionToLanguage` (`Threshold = 0.8`) → **Merge** `DimLanguage` → coalesce `[language_id]` with derived `Language ID`.
3. Replace `null` `user_id` → `"ANON"`; **Merge** `reviewed_by` against `DimUser[User ID]` → `Reviewer` (`null`→`"Unassigned"`).
4. Add `Submitted Date`, `Reviewed Date`, `Turnaround Hours` (`reviewed_at - created_at`), `Age Days (at refresh)`, `Aging Bucket` (`0–2 days`, `3–7 days`, `8–30 days`, `30+ days`, `Reviewed`), replace `null` `rejection_reason` → `"N/A"`, standardize `origin`.

---

## 4. ETL Quality Checklist

- [ ] Every loaded query shows **0% Error** in Column quality.
- [ ] Staging and helper queries have **Enable load** unchecked (italicized).
- [ ] Every Applied Step is descriptively renamed.
- [ ] `email` and `password_hash` do not exist in `DimUser` or any loaded table.
