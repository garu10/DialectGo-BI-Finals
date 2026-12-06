-- ============================================================================
-- DialectGo Local MySQL 8.0+ Schema (Schema-Only — Zero Dummy Data)
-- Designed to hold real exported records from DialectGo's Supabase database.
--
-- Usage:
--   1. Import directly: mysql -u root -p < mysql-schema.sql
--   2. Or use scripts/export-supabase-to-mysql.mjs to bundle this schema
--      together with your real Supabase data into one self-contained .sql file.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS dialectgo_bi
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE dialectgo_bi;

SET FOREIGN_KEY_CHECKS = 0;

-- ─── 1. Languages ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS languages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL,
  region_group VARCHAR(40) NULL,
  primary_region VARCHAR(80) NULL,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── 2. Profiles (Users & Admins) ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS profiles (
  id CHAR(36) PRIMARY KEY,
  username VARCHAR(80) NULL,
  first_name VARCHAR(80) NULL,
  last_name VARCHAR(80) NULL,
  middle_name VARCHAR(80) NULL,
  email VARCHAR(160) NULL,
  birth_date DATE NULL,
  address_line VARCHAR(255) NULL,
  country VARCHAR(80) NULL,
  province VARCHAR(80) NULL,
  city VARCHAR(80) NULL,
  preferred_language_code VARCHAR(20) NULL,
  profile_avatar_url TEXT NULL,
  password_hash VARCHAR(255) NULL COMMENT 'Local MySQL login hash (populated during export for offline admin auth)',
  role VARCHAR(30) NOT NULL DEFAULT 'user',
  is_disabled TINYINT(1) NOT NULL DEFAULT 0,
  streak_count INT NOT NULL DEFAULT 0,
  last_active_at DATETIME NULL,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_profiles_email (email),
  INDEX idx_profiles_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── 3. Dictionary Entries & Translations ───────────────────────────────────
CREATE TABLE IF NOT EXISTS dictionary_entries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  word_term VARCHAR(200) NOT NULL,
  definition TEXT NULL,
  part_of_speech VARCHAR(60) NULL,
  example_usage TEXT NULL,
  language_id INT NULL,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_dict_lang (language_id),
  INDEX idx_dict_term (word_term),
  CONSTRAINT fk_dict_language FOREIGN KEY (language_id) REFERENCES languages(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS dictionary_translations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  source_entry_id INT NOT NULL,
  target_entry_id INT NOT NULL,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_dt_src (source_entry_id),
  INDEX idx_dt_tgt (target_entry_id),
  CONSTRAINT fk_dt_src FOREIGN KEY (source_entry_id) REFERENCES dictionary_entries(id) ON DELETE CASCADE,
  CONSTRAINT fk_dt_tgt FOREIGN KEY (target_entry_id) REFERENCES dictionary_entries(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_saved_words (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  dictionary_id INT NOT NULL,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_usw_user (user_id),
  INDEX idx_usw_dict (dictionary_id),
  CONSTRAINT fk_usw_user FOREIGN KEY (user_id)       REFERENCES profiles(id)           ON DELETE CASCADE,
  CONSTRAINT fk_usw_dict FOREIGN KEY (dictionary_id) REFERENCES dictionary_entries(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── 4. Dialect Wiki Submissions, Votes, Comments & Bookmarks ───────────────
CREATE TABLE IF NOT EXISTS dialect_submissions (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NULL,
  source_term VARCHAR(255) NOT NULL,
  region VARCHAR(100) NULL,
  category VARCHAR(60) NULL,
  translation TEXT NOT NULL,
  usage_example TEXT NULL,
  sentiment_tag VARCHAR(60) NULL,
  type VARCHAR(30) NOT NULL DEFAULT 'Term',
  status VARCHAR(30) NOT NULL DEFAULT 'pending',
  upvotes INT NOT NULL DEFAULT 0,
  downvotes INT NOT NULL DEFAULT 0,
  views INT NOT NULL DEFAULT 0,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sub_user (user_id),
  INDEX idx_sub_status (status),
  INDEX idx_sub_region (region),
  CONSTRAINT fk_sub_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS submission_votes (
  id CHAR(36) PRIMARY KEY,
  submission_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  vote_type TINYINT NOT NULL,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_sub_vote (submission_id, user_id),
  CONSTRAINT fk_sv_sub  FOREIGN KEY (submission_id) REFERENCES dialect_submissions(id) ON DELETE CASCADE,
  CONSTRAINT fk_sv_user FOREIGN KEY (user_id)       REFERENCES profiles(id)            ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wiki_comments (
  id CHAR(36) PRIMARY KEY,
  submission_id CHAR(36) NOT NULL,
  user_id CHAR(36) NULL,
  content TEXT NOT NULL,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_wc_sub (submission_id),
  CONSTRAINT fk_wc_sub  FOREIGN KEY (submission_id) REFERENCES dialect_submissions(id) ON DELETE CASCADE,
  CONSTRAINT fk_wc_user FOREIGN KEY (user_id)       REFERENCES profiles(id)            ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wiki_bookmarks (
  id CHAR(36) PRIMARY KEY,
  submission_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_wb_user_sub (user_id, submission_id),
  CONSTRAINT fk_wb_sub  FOREIGN KEY (submission_id) REFERENCES dialect_submissions(id) ON DELETE CASCADE,
  CONSTRAINT fk_wb_user FOREIGN KEY (user_id)       REFERENCES profiles(id)            ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── 5. Dialect Corpus ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS dialect_corpus (
  id CHAR(36) PRIMARY KEY,
  source_text TEXT NOT NULL,
  dialect_translation TEXT NULL,
  standard_term TEXT NULL,
  sentiment_score DECIMAL(10, 4) NULL,
  weight DECIMAL(10, 4) NULL,
  dialect VARCHAR(80) NULL,
  region VARCHAR(100) NULL,
  context_tag VARCHAR(80) NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'validated',
  part_of_speech VARCHAR(60) NULL,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_corpus_dialect (dialect),
  INDEX idx_corpus_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── 6. Translation History, Bookmarks, Feedback & Reports ──────────────────
CREATE TABLE IF NOT EXISTS translation_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(36) NULL,
  source_text TEXT NOT NULL,
  translated_text TEXT NOT NULL,
  source_language_id INT NULL,
  target_language_id INT NULL,
  source_type VARCHAR(30) NOT NULL DEFAULT 'text',
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_th_user (user_id),
  INDEX idx_th_src_lang (source_language_id),
  INDEX idx_th_tgt_lang (target_language_id),
  INDEX idx_th_created (created_at),
  CONSTRAINT fk_th_user     FOREIGN KEY (user_id)            REFERENCES profiles(id)  ON DELETE SET NULL,
  CONSTRAINT fk_th_src_lang FOREIGN KEY (source_language_id) REFERENCES languages(id) ON DELETE SET NULL,
  CONSTRAINT fk_th_tgt_lang FOREIGN KEY (target_language_id) REFERENCES languages(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS saved_translations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  translation_id INT NOT NULL,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_st_user (user_id),
  CONSTRAINT fk_st_user  FOREIGN KEY (user_id)        REFERENCES profiles(id)            ON DELETE CASCADE,
  CONSTRAINT fk_st_trans FOREIGN KEY (translation_id) REFERENCES translation_history(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_feedback (
  id INT AUTO_INCREMENT PRIMARY KEY,
  translation_id INT NOT NULL UNIQUE,
  user_id CHAR(36) NULL,
  rating TINYINT NOT NULL COMMENT '1 = positive, 0 = negative',
  comment TEXT NULL,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_fb_user (user_id),
  CONSTRAINT fk_fb_trans FOREIGN KEY (translation_id) REFERENCES translation_history(id) ON DELETE CASCADE,
  CONSTRAINT fk_fb_user  FOREIGN KEY (user_id)        REFERENCES profiles(id)            ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS translation_reports (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NULL,
  translation_id INT NULL,
  source_text TEXT NULL,
  translated_text TEXT NULL,
  source_lang VARCHAR(60) NULL,
  target_lang VARCHAR(60) NULL,
  target_dialect VARCHAR(80) NULL,
  breakdown JSON NULL,
  sentiment_analysis JSON NULL,
  customization_params JSON NULL,
  customized_text TEXT NULL,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_tr_user (user_id),
  INDEX idx_tr_trans (translation_id),
  CONSTRAINT fk_tr_user  FOREIGN KEY (user_id)        REFERENCES profiles(id)            ON DELETE SET NULL,
  CONSTRAINT fk_tr_trans FOREIGN KEY (translation_id) REFERENCES translation_history(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── 7. User Recommended Translations (Review Queue) ─────────────────────────
CREATE TABLE IF NOT EXISTS user_recommended_translations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(36) NULL,
  source_text TEXT NOT NULL,
  user_translation TEXT NULL,
  translated_text TEXT NULL,
  suggested_translation TEXT NULL,
  source_language_id INT NULL,
  target_language_id INT NULL,
  source_language VARCHAR(60) NULL,
  target_language VARCHAR(60) NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'pending',
  rejection_reason TEXT NULL,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_rec_user (user_id),
  INDEX idx_rec_status (status),
  CONSTRAINT fk_rec_user     FOREIGN KEY (user_id)            REFERENCES profiles(id)  ON DELETE SET NULL,
  CONSTRAINT fk_rec_src_lang FOREIGN KEY (source_language_id) REFERENCES languages(id) ON DELETE SET NULL,
  CONSTRAINT fk_rec_tgt_lang FOREIGN KEY (target_language_id) REFERENCES languages(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── 8. Search History & Notifications ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS search_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(36) NULL,
  search_term VARCHAR(200) NOT NULL,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sh_user (user_id),
  CONSTRAINT fk_sh_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  recipient_id CHAR(36) NULL,
  title VARCHAR(255) NULL,
  message TEXT NULL,
  type VARCHAR(50) NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_an_recipient (recipient_id),
  CONSTRAINT fk_an_recipient FOREIGN KEY (recipient_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NULL,
  title VARCHAR(255) NULL,
  message TEXT NULL,
  type VARCHAR(50) NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_user (user_id),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- OPTIONAL POST-IMPORT HELPERS (Uncomment and run after importing real data)
-- ============================================================================
-- 1) Read-only MySQL user for Power BI Desktop (ODBC / Connector):
-- CREATE USER IF NOT EXISTS 'powerbi_reader'@'%' IDENTIFIED WITH mysql_native_password BY 'PowerBI@123';
-- GRANT SELECT ON dialectgo_bi.* TO 'powerbi_reader'@'%';
-- FLUSH PRIVILEGES;
--
-- 2) If you imported raw CSV files and need a local login password on an
--    existing exported admin profile (password below = Admin@123):
-- UPDATE profiles
-- SET password_hash = '$2b$10$29VZ05FShTHJJKPoadYMX.WO4JEudgUAEIP2CDGRYUC.gMbGTVbde'
-- WHERE role = 'admin' AND (password_hash IS NULL OR password_hash = '');

