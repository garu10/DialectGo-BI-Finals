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

