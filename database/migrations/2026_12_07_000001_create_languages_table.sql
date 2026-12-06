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

