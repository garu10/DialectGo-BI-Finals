# 03 — Database Design (MySQL `dialectgo_bi`)

MySQL 8.4 LTS runs on the **MacBook**. It is the central repository for the Web UI and the only data source for Power BI.

---

## 1. Design Principles

1. **Subset, not a full copy.** Keep **6** of the Capstone's 18+ tables—strictly the tables backing the Web UI's 3 data-entry workspaces plus their dimension tables ([why](#4-excluded-capstone-tables-and-why)).
2. **Keep Capstone table and column names** wherever possible, so the existing queries in `backend/admin/services/admin.mysql.service.js` and the export script can be reused.
3. **Integrity lives in the database too**, not only in the UI. Use FKs, `NOT NULL`, `CHECK` (enforced since MySQL 8.0.16), defaults, and indexes on every filter or join column.
4. **Track where each row came from.** An `origin` column (`capstone_import` | `web_ui`) separates imported Capstone rows from rows entered through the Web UI. The dashboard can then prove that "data entered in the Web UI reaches Power BI".
5. **Track the review workflow.** `reviewed_by` and `reviewed_at` on both moderation queues enable turnaround and reviewer-workload analytics. The Capstone did not have these columns.
6. **Clean legacy data in Power Query, not in SQL.** Imported data is left as-is: messy cities, mixed POS labels, duplicates. The ETL steps then show up in Power BI's *Applied Steps* for the rubric. New dirty data is **prevented** by the Web UI (dropdowns, trimming, duplicate warnings).

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    languages ||--o{ dictionary_entries : "language_id"
    languages ||--o{ dialect_corpus : "language_id"
    languages ||--o{ dialect_submissions : "language_id"
    dictionary_entries ||--o{ dictionary_translations : "source_entry_id"
    dictionary_entries ||--o{ dictionary_translations : "target_entry_id"
    dialect_submissions |o--o{ dialect_corpus : "promoted_from_submission_id"
    profiles ||--o{ dialect_submissions : "user_id (contributor)"
    profiles ||--o{ dialect_submissions : "reviewed_by"
    profiles ||--o{ dictionary_entries : "created_by"
    profiles ||--o{ dictionary_translations : "created_by"
    profiles ||--o{ dialect_corpus : "created_by"

    languages {
        INT id PK
        VARCHAR code UK
        VARCHAR name
        VARCHAR region_group
        TINYINT is_active
    }
    profiles {
        CHAR36 id PK
        VARCHAR email
        VARCHAR role
        TINYINT is_disabled
        VARCHAR province
        VARCHAR city
        DATETIME created_at
    }
    dictionary_entries {
        INT id PK
        VARCHAR word_term
        VARCHAR part_of_speech
        INT language_id FK
        VARCHAR origin
    }
    dictionary_translations {
        INT id PK
        INT source_entry_id FK
        INT target_entry_id FK
        VARCHAR context_note
        VARCHAR origin
    }
    dialect_corpus {
        CHAR36 id PK
        INT language_id FK
        VARCHAR source_text
        VARCHAR standard_term
        VARCHAR dialect
        TINYINT sentiment_score
        VARCHAR status
        VARCHAR origin
    }
    dialect_submissions {
        CHAR36 id PK
        INT language_id FK
        VARCHAR category
        VARCHAR status
        DATETIME reviewed_at
    }
```

---

## 3. Table Catalogue

| # | Table | Type | Web UI page | Operations from UI | Capstone rows* |
| :-: | :--- | :--- | :--- | :--- | ---: |
| 1 | `languages` | Lookup / dimension | *(seeded dropdown)* | Read (`GET /api/languages`) | 3 |
| 2 | `profiles` | Dimension | *(auth + attribution)* | Local admin auth + contributor dimension | 93 |
| 3 | `dictionary_entries` | Content fact | Dictionary | **Full CRUD** | 8,829 |
| 4 | `dictionary_translations` | Link / pair fact | Dictionary *(same page & modal)* | **Create, Read, Delete** | 17,658 |
| 5 | `dialect_corpus` | AI lexicon fact | Dialect Corpus *(+ Promote from Wiki)* | **Full CRUD** | 1,289 |
| 6 | `dialect_submissions` | Community fact | Wiki Moderation | **Full CRUD** + Review + Promote | 11 |

\*Exact counts verified from `npm run db:export` (**27,883** total Capstone rows across the 6 tables).

---

## 4. Excluded Capstone Tables (and Why)

| Excluded table(s) | Reason |
| :--- | :--- |
| `translation_history`, `user_feedback`, `user_recommended_translations` | Not part of the focused Lexicon/Corpus/Wiki Web UI data-entry scope |
| `search_history`, `submission_votes`, `wiki_comments`, `wiki_bookmarks` | Mobile behavioral/social logs without admin forms |
| `saved_translations`, `user_saved_words`, `translation_reports` | Personal mobile bookmarks and export artifacts |
| `notifications`, `admin_notifications` | System-generated messages |
| `auth.users`, sessions, devices, security alerts, activity logs, games | Security/gamification domains outside BI scope |

---

## 5. DDL — `database/01_schema.sql`

```sql
CREATE DATABASE IF NOT EXISTS dialectgo_bi
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE dialectgo_bi;

-- 1. languages ---------------------------------------------------------------
CREATE TABLE languages (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  code           VARCHAR(20)  NOT NULL,
  name           VARCHAR(80)  NOT NULL,
  region_group   VARCHAR(40)  NULL COMMENT 'Luzon / Visayas / Mindanao / International',
  primary_region VARCHAR(80)  NULL,
  is_active      TINYINT(1)   NOT NULL DEFAULT 1,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_languages_code UNIQUE (code),
  CONSTRAINT uq_languages_name UNIQUE (name)
) ENGINE=InnoDB;

-- 2. profiles ----------------------------------------------------------------
CREATE TABLE profiles (
  id             CHAR(36)     NOT NULL DEFAULT (UUID()) PRIMARY KEY,
  username       VARCHAR(80)  NULL,
  first_name     VARCHAR(80)  NULL,
  last_name      VARCHAR(80)  NULL,
  email          VARCHAR(160) NULL,
  birth_date     DATE         NULL,
  province       VARCHAR(80)  NULL,
  city           VARCHAR(80)  NULL,
  role           VARCHAR(10)  NOT NULL DEFAULT 'user',
  is_disabled    TINYINT(1)   NOT NULL DEFAULT 0,
  streak_count   INT          NOT NULL DEFAULT 0,
  last_active_at DATETIME     NULL,
  password_hash  VARCHAR(255) NULL COMMENT 'Only admins who log in to the Web UI',
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME     NULL ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT ck_profiles_role   CHECK (role IN ('user','guest','admin')),
  CONSTRAINT ck_profiles_streak CHECK (streak_count >= 0),
  INDEX idx_profiles_email (email),
  INDEX idx_profiles_role (role),
  INDEX idx_profiles_created (created_at)
) ENGINE=InnoDB;

-- 3. dictionary_entries ------------------------------------------------------
CREATE TABLE dictionary_entries (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  word_term      VARCHAR(200) NOT NULL,
  definition     TEXT         NULL,
  part_of_speech VARCHAR(60)  NULL,
  example_usage  TEXT         NULL,
  language_id    INT          NOT NULL,
  created_by     CHAR(36)     NULL,
  origin         VARCHAR(20)  NOT NULL DEFAULT 'web_ui',
  created_at     DATETIME     NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'NULL for capstone_import rows (source had no timestamp)',
  updated_at     DATETIME     NULL ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_dict_language FOREIGN KEY (language_id) REFERENCES languages(id) ON DELETE RESTRICT,
  CONSTRAINT fk_dict_creator  FOREIGN KEY (created_by)  REFERENCES profiles(id)  ON DELETE SET NULL,
  CONSTRAINT ck_dict_origin   CHECK (origin IN ('capstone_import','web_ui')),
  CONSTRAINT ck_dict_term     CHECK (CHAR_LENGTH(TRIM(word_term)) > 0),
  INDEX idx_dict_lang_term (language_id, word_term),
  INDEX idx_dict_pos (part_of_speech)
) ENGINE=InnoDB;
-- No UNIQUE(language_id, word_term): legacy data has ~1,630 duplicate groups.
-- New duplicates are blocked by the API (/dictionary/check-duplicate) and legacy
-- duplicates are flagged in Power Query.

-- 4. dictionary_translations (cross-language pairs on the Dictionary page) -
CREATE TABLE dictionary_translations (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  source_entry_id INT          NOT NULL,
  target_entry_id INT          NOT NULL,
  context_note    VARCHAR(255) NULL COMMENT 'Usage/register nuance, e.g. formal, Batangas slang',
  created_by      CHAR(36)     NULL,
  origin          VARCHAR(20)  NOT NULL DEFAULT 'web_ui',
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_dt_pair   UNIQUE (source_entry_id, target_entry_id),
  CONSTRAINT fk_dt_src    FOREIGN KEY (source_entry_id) REFERENCES dictionary_entries(id) ON DELETE CASCADE,
  CONSTRAINT fk_dt_tgt    FOREIGN KEY (target_entry_id) REFERENCES dictionary_entries(id) ON DELETE CASCADE,
  CONSTRAINT fk_dt_user   FOREIGN KEY (created_by)      REFERENCES profiles(id)           ON DELETE SET NULL,
  CONSTRAINT ck_dt_diff   CHECK (source_entry_id <> target_entry_id),
  CONSTRAINT ck_dt_origin CHECK (origin IN ('capstone_import','web_ui')),
  INDEX idx_dt_tgt (target_entry_id)
) ENGINE=InnoDB;

-- 5. dialect_corpus (curated NLP/canonicalization lexicon) -------------------
CREATE TABLE dialect_corpus (
  id                          CHAR(36)      NOT NULL DEFAULT (UUID()) PRIMARY KEY,
  language_id                 INT           NULL COMMENT 'NULL for legacy rows; derived from dialect in Power Query',
  source_text                 VARCHAR(255)  NOT NULL COMMENT 'Colloquial or regional dialect term/phrase',
  dialect_translation         TEXT          NULL COMMENT 'Expanded dialect/English gloss',
  standard_term               VARCHAR(255)  NULL COMMENT 'Standardized equivalent used by the translator pipeline',
  dialect                     VARCHAR(80)   NOT NULL COMMENT 'e.g. General Tagalog, Batangeño, General Cebuano, Boholano',
  region                      VARCHAR(100)  NULL,
  part_of_speech              VARCHAR(60)   NULL,
  context_tag                 VARCHAR(80)   NULL,
  sentiment_score             DECIMAL(10,4) NOT NULL DEFAULT 0.0000 COMMENT 'Category/intensity ID 0-15 from sentiment_categories.json',
  weight                      DECIMAL(10,4) NOT NULL DEFAULT 1.0000 COMMENT 'Lookup priority weight (1.0 - 2.0)',
  status                      VARCHAR(15)   NOT NULL DEFAULT 'validated',
  promoted_from_submission_id CHAR(36)      NULL COMMENT 'Set when promoted from a verified Wiki submission',
  created_by                  CHAR(36)      NULL,
  origin                      VARCHAR(20)   NOT NULL DEFAULT 'web_ui',
  created_at                  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at                  DATETIME      NULL ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_corp_lang     FOREIGN KEY (language_id)                 REFERENCES languages(id)           ON DELETE SET NULL,
  CONSTRAINT fk_corp_wiki     FOREIGN KEY (promoted_from_submission_id) REFERENCES dialect_submissions(id) ON DELETE SET NULL,
  CONSTRAINT fk_corp_creator  FOREIGN KEY (created_by)                  REFERENCES profiles(id)            ON DELETE SET NULL,
  CONSTRAINT ck_corp_status   CHECK (status IN ('validated','draft','archived')),
  CONSTRAINT ck_corp_weight   CHECK (weight >= 0 AND weight <= 5),
  CONSTRAINT ck_corp_origin   CHECK (origin IN ('capstone_import','web_ui')),
  CONSTRAINT ck_corp_text     CHECK (CHAR_LENGTH(TRIM(source_text)) > 0),
  INDEX idx_corp_dialect (dialect),
  INDEX idx_corp_status (status),
  INDEX idx_corp_lang (language_id),
  INDEX idx_corp_term (source_text(100))
) ENGINE=InnoDB;

-- 6. dialect_submissions (Wiki) ---------------------------------------------
CREATE TABLE dialect_submissions (
  id               CHAR(36)     NOT NULL DEFAULT (UUID()) PRIMARY KEY,
  user_id          CHAR(36)     NULL COMMENT 'Contributor',
  language_id      INT          NULL COMMENT 'NULL for legacy rows; derived from region in Power Query',
  source_term      VARCHAR(255) NOT NULL,
  translation      TEXT         NOT NULL,
  region           VARCHAR(100) NULL,
  category         VARCHAR(60)  NULL,
  type             VARCHAR(30)  NOT NULL DEFAULT 'Term',
  usage_example    TEXT         NULL,
  sentiment_tag    VARCHAR(60)  NULL,
  status           VARCHAR(10)  NOT NULL DEFAULT 'pending',
  upvotes          INT          NOT NULL DEFAULT 0,
  views            INT          NOT NULL DEFAULT 0,
  rejection_reason VARCHAR(255) NULL,
  reviewed_by      CHAR(36)     NULL,
  reviewed_at      DATETIME     NULL,
  origin           VARCHAR(20)  NOT NULL DEFAULT 'web_ui',
  created_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME     NULL ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_sub_user     FOREIGN KEY (user_id)     REFERENCES profiles(id)  ON DELETE SET NULL,
  CONSTRAINT fk_sub_language FOREIGN KEY (language_id) REFERENCES languages(id) ON DELETE SET NULL,
  CONSTRAINT fk_sub_reviewer FOREIGN KEY (reviewed_by) REFERENCES profiles(id)  ON DELETE SET NULL,
  CONSTRAINT ck_sub_status   CHECK (status IN ('pending','verified','rejected')),
  CONSTRAINT ck_sub_counts   CHECK (upvotes >= 0 AND views >= 0),
  CONSTRAINT ck_sub_origin   CHECK (origin IN ('capstone_import','web_ui')),
  CONSTRAINT ck_sub_reject   CHECK (status <> 'rejected' OR origin = 'capstone_import' OR rejection_reason IS NOT NULL),
  INDEX idx_sub_status (status),
  INDEX idx_sub_created (created_at)
) ENGINE=InnoDB;
```

*(Authoritative incremental DDL lives in `database/migrations/2026_12_07_000001`–`000006` and `database/01_schema.sql`.)*

---

## 6. Business Rules (Enforced by API + DB)

| # | Rule | Where enforced |
| :-: | :--- | :--- |
| BR1 | A dictionary entry must have a term and a language. POS must come from the controlled list. | Joi + `NOT NULL` + FK |
| BR2 | Creating an entry whose `LOWER(TRIM(word_term))` already exists for the same language is **blocked** unless the admin ticks "Save anyway (homonym)". | Service (`check-duplicate`) |
| BR3 | A review can only move `pending → verified/rejected` on Wiki submissions. Re-opening is allowed only through Edit, which resets the row to `pending`. | Service |
| BR4 | Every review stamps `reviewed_by = req.user.id` and `reviewed_at = NOW()`. | Service |
| BR5 | Rejecting requires a `rejection_reason` (5–255 characters). | Joi + `ck_sub_reject` |
| BR6 | All text inputs are trimmed. Empty strings become `NULL` for optional fields. | Joi `.trim()` + `.empty('')` |
| BR7 | `dictionary_translations` cannot link a word to itself (`ck_dt_diff`) or to a word of the **same** language (checked in service), and duplicate pairs are blocked (`uq_dt_pair`). | Service + DB |
| BR8 | Promoting a verified Wiki submission (`POST /wiki/:id/promote`) inserts a row into `dialect_corpus` with `promoted_from_submission_id` inside a transaction and skips `Question`-type submissions. | Service |
| BR9 | Duplicate `(LOWER(TRIM(source_text)), dialect)` corpus rules trigger a warning in the Web UI; admins pick named Sentiment Categories and Weight presets rather than raw floats. | Service + Web UI |

---

## 7. Seeding Strategy

### 7.1 Database accounts — `database/02_users.sql`

```sql
CREATE USER IF NOT EXISTS 'dialectgo_app'@'localhost' IDENTIFIED BY 'CHANGE_ME_app_pw';
GRANT SELECT, INSERT, UPDATE, DELETE ON dialectgo_bi.* TO 'dialectgo_app'@'localhost';

CREATE USER IF NOT EXISTS 'powerbi_reader'@'%' IDENTIFIED BY 'CHANGE_ME_pbi_pw';
GRANT SELECT ON dialectgo_bi.* TO 'powerbi_reader'@'%';
FLUSH PRIVILEGES;
```

### 7.2 Reference seed — `database/03_reference_seed.sql`

1. Insert `languages` using the **same `id` values** as Supabase, so foreign keys in the Capstone export still match. The capstone has 3 languages; confirm with `SELECT * FROM languages` after export. Add regional languages used by wiki submissions (for example Hiligaynon) later through the **Languages** page.
2. Create (or promote) one admin account with a bcrypt password. Generate the hash on the Mac:

   ```bash
   cd api && node --input-type=module -e "import b from 'bcryptjs'; console.log(b.hashSync('ChangeMe@123', 10))"
   ```

   ```sql
   UPDATE profiles SET password_hash = '<paste hash>', role = 'admin'
   WHERE email = 'admin@dialectgo.com';
   ```

### 7.3 Capstone data — `database/04_capstone_seed.sql` (generated, **gitignored**)

Adapt `.agent/skills/mysql-powerbi-integration/scripts/export-supabase-to-mysql.mjs` into `scripts/export-supabase-subset.mjs`:

| Change | Detail |
| :--- | :--- |
| `TABLES` | Only the **6** tables above, in FK order: `languages, profiles, dictionary_entries, dictionary_translations, dialect_submissions, dialect_corpus` |
| Columns | Export only the columns in the DDL above (including `dictionary_translations.context_note` if present, else `NULL`). |
| `origin` | Set `'capstone_import'` on every fact row |
| `dictionary_entries.created_at` | `NULL` (the Supabase table had no timestamp) |
| `dialect_corpus.language_id` | Leave `NULL` on import; Power Query derives/coalesces `Language ID` so legacy & Web UI rows unify cleanly |
| Timestamps | Convert `timestamptz` to Philippine local time (`Asia/Manila`, UTC+8) as `YYYY-MM-DD HH:MM:SS` |
| Fallback | Pass `--from-csv ./supabase-csvs` if exporting via CSV |

Run via the Node runner:

```bash
npm run db:migrate
npm run db:export
npm run db:seed
```

---

## 8. Verification Queries

```sql
USE dialectgo_bi;
SELECT 'languages' t, COUNT(*) n FROM languages UNION ALL
SELECT 'profiles', COUNT(*) FROM profiles UNION ALL
SELECT 'dictionary_entries', COUNT(*) FROM dictionary_entries UNION ALL
SELECT 'dictionary_translations', COUNT(*) FROM dictionary_translations UNION ALL
SELECT 'dialect_corpus', COUNT(*) FROM dialect_corpus UNION ALL
SELECT 'dialect_submissions', COUNT(*) FROM dialect_submissions;

-- Rows entered via the Web UI (should grow during the demo)
SELECT 'dictionary' t, COUNT(*) FROM dictionary_entries WHERE origin='web_ui' UNION ALL
SELECT 'dict_pairs', COUNT(*) FROM dictionary_translations WHERE origin='web_ui' UNION ALL
SELECT 'corpus', COUNT(*) FROM dialect_corpus WHERE origin='web_ui' UNION ALL
SELECT 'wiki', COUNT(*) FROM dialect_submissions WHERE origin='web_ui';

-- Orphan check (should be 0)
SELECT COUNT(*) FROM dictionary_translations dt
LEFT JOIN dictionary_entries s ON s.id = dt.source_entry_id
WHERE s.id IS NULL;
```
