-- ============================================================================
-- DialectGo BI — MySQL 8.4 Schema (6-Table Curated Subset)
-- Host: macOS (local MySQL 8.4 LTS, UTC+08:00)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS dialectgo_bi
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE dialectgo_bi;

-- 1. languages ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS languages (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  code           VARCHAR(20)  NOT NULL,
  name           VARCHAR(80)  NOT NULL,
  region_group   VARCHAR(40)  NULL COMMENT 'Luzon / Visayas / Mindanao / International',
  primary_region VARCHAR(80)  NULL,
  is_active      TINYINT(1)   NOT NULL DEFAULT 1,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_languages_code UNIQUE (code),
  CONSTRAINT uq_languages_name UNIQUE (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 2. profiles ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS profiles (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 3. dictionary_entries ------------------------------------------------------
CREATE TABLE IF NOT EXISTS dictionary_entries (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 4. dictionary_translations (cross-language pairs on the Dictionary page) -
CREATE TABLE IF NOT EXISTS dictionary_translations (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 5. dialect_submissions (Wiki) ---------------------------------------------
CREATE TABLE IF NOT EXISTS dialect_submissions (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 6. dialect_corpus (curated NLP/canonicalization lexicon) -------------------
CREATE TABLE IF NOT EXISTS dialect_corpus (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

