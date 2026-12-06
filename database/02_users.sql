-- ============================================================================
-- DialectGo BI — Least-Privilege MySQL Accounts
-- Edit the placeholder passwords before running: mysql -u root -p < database/02_users.sql
-- ============================================================================

CREATE USER IF NOT EXISTS 'dialectgo_app'@'localhost'
  IDENTIFIED BY 'CHANGE_ME_app_pw';
GRANT SELECT, INSERT, UPDATE, DELETE ON dialectgo_bi.* TO 'dialectgo_app'@'localhost';

CREATE USER IF NOT EXISTS 'dialectgo_app'@'127.0.0.1'
  IDENTIFIED BY 'CHANGE_ME_app_pw';
GRANT SELECT, INSERT, UPDATE, DELETE ON dialectgo_bi.* TO 'dialectgo_app'@'127.0.0.1';

-- Read-only account for Windows Power BI Desktop (ODBC / LAN)
CREATE USER IF NOT EXISTS 'powerbi_reader'@'%'
  IDENTIFIED BY 'CHANGE_ME_pbi_pw';
GRANT SELECT ON dialectgo_bi.* TO 'powerbi_reader'@'%';

FLUSH PRIVILEGES;

