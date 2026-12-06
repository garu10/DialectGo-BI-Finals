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

