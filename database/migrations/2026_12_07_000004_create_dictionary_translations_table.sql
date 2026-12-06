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

