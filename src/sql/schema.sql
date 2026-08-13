CREATE TABLE IF NOT EXISTS urls (
  id            BIGINT UNSIGNED PRIMARY KEY,
  code          VARCHAR(16) NOT NULL,
  long_url      TEXT NOT NULL,
  created_at    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expires_at    TIMESTAMP(3) NULL,
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  click_count   BIGINT UNSIGNED NOT NULL DEFAULT 0,
  UNIQUE KEY uk_code (code),
  KEY idx_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
