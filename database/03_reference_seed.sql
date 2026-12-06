-- ============================================================================
-- DialectGo BI — Reference Seed & Local Admin Login Setup
-- Run AFTER importing 04_capstone_seed.sql (if using Capstone data):
--   mysql -u root -p dialectgo_bi < database/03_reference_seed.sql
-- ============================================================================

USE dialectgo_bi;

-- 1. Core languages (only inserted if table is empty / IDs missing)
INSERT IGNORE INTO languages (id, code, name, region_group, primary_region, is_active) VALUES
  (1, 'en',  'English',  'International', 'International', 1),
  (2, 'tl',  'Tagalog',  'Luzon',         'Metro Manila / CALABARZON', 1),
  (3, 'ceb', 'Cebuano',  'Visayas',       'Central Visayas', 1);

-- 2. Ensure at least one local admin account has a bcrypt password_hash.
-- Generate a fresh hash on macOS with:
--   cd api && node --input-type=module -e "import b from 'bcryptjs'; console.log(b.hashSync('ChangeMe@123', 10))"
--
-- Option A: Promote/set password on an existing imported admin profile:
-- UPDATE profiles
-- SET password_hash = '<PASTE_BCRYPT_HASH>', role = 'admin', is_disabled = 0
-- WHERE email = 'admin@dialectgo.com';
--
-- Option B: Insert a standalone local admin if starting without Capstone profiles
-- (default hash below corresponds to Admin@123 — replace before demo):
INSERT IGNORE INTO profiles (
  id, username, first_name, last_name, email, role, is_disabled, password_hash
) VALUES (
  '00000000-0000-0000-0000-000000000001',
  'admin',
  'DialectGo',
  'Administrator',
  'admin@dialectgo.com',
  'admin',
  0,
  '$2b$10$29VZ05FShTHJJKPoadYMX.WO4JEudgUAEIP2CDGRYUC.gMbGTVbde'
);

