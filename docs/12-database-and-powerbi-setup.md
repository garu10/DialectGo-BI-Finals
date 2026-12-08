# 12 — Local Database & Power BI Setup Guide

This guide walks through setting up the **DialectGo BI** MySQL database locally from scratch using CLI scripts (with no database GUI required), exporting and importing `.sql` snapshots, and configuring **Power BI Desktop** to automatically import and refresh full tables or specific columns.

---

## 1. Prerequisites

Ensure the following tools are installed and available in your `PATH`:

| Tool | Version / Variant | Notes |
| :--- | :--- | :--- |
| **Git** | Any recent version | For cloning the repository |
| **Node.js & npm** | Node 20.19+ / npm 10+ | Runs automated DB migrations, seeders, and optional API/Web apps |
| **MySQL Server** | 8.4 LTS (or 8.0+ / 9.x) | Local database engine (`127.0.0.1:3306`) |
| **Power BI Desktop** | 64-bit (`x64`) | Microsoft Store version or `PBIDesktopSetup_x64.exe` |
| **MySQL Connector/ODBC** | 64-bit (`x64`) MSI (8.4 LTS / 8.x / 9.x) | Required for Power BI ODBC connectivity (`DialectGo_BI` DSN) |

Verify Git, Node, npm, and MySQL in a terminal:

```bash
git --version
node -v
npm -v
mysql --version
```

> **Windows PowerShell tip:** If `mysql` is installed under `C:\Program Files\MySQL\MySQL Server 8.4\bin` (or `8.0` / `9.x`) and not yet on your `PATH`, add that `bin` folder to your Windows **Environment Variables ➔ Path**.

---

## 2. Clone the Repository

```bash
git clone https://github.com/garu10/DialectGo-BI-Finals.git
cd DialectGo-BI-Finals
```

---

## 3. Install Dependencies

Install both backend (`api/`) and frontend (`web/`) packages from the repository root (the migration and seeder scripts reuse `dotenv`, `mysql2`, and `bcryptjs` from `api/`):

```bash
npm run install:all
```

---

## 4. Configure Environment Variables

Copy the example environment files for `api/` and `web/`:

**macOS / Linux (bash / zsh):**
```bash
cp api/.env.example api/.env
cp web/.env.example web/.env
```

**Windows (PowerShell):**
```powershell
Copy-Item api/.env.example api/.env
Copy-Item web/.env.example web/.env
```

Open `api/.env` and verify the MySQL connection settings:

```dotenv
NODE_ENV=development
PORT=5001
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
LOG_LEVEL=info

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=dialectgo_app
DB_PASSWORD=your_app_password
DB_NAME=dialectgo_bi
DB_CONNECTION_LIMIT=10

JWT_SECRET=replace_with_at_least_32_random_characters
JWT_EXPIRES_IN=8h
```

> **Automatic migration credentials:** `database/migrate.mjs` uses `DB_USER` / `DB_PASSWORD` from `api/.env` (or optional `MIGRATION_DB_USER` / `MIGRATION_DB_PASSWORD` if you want migrations to run as `root` while the app uses `dialectgo_app`).

---

## 5. Exporting a Database Snapshot (`.sql`)

If a populated `dialectgo_bi` database already exists on another machine or in Supabase, export a `.sql` seed file before importing on a fresh machine. *(Note: `database/04_capstone_seed.sql` and `*backup*.sql` are gitignored in `database/.gitignore` so raw data dumps are shared directly rather than committed to Git.)*

### Option A — Export Live MySQL Data (`mysqldump`)

Run this on the machine that holds the live MySQL database:

```bash
mysqldump -u root -p --single-transaction --routines --triggers \
  --databases dialectgo_bi > database/04_capstone_seed.sql
```

Or export **data only** (no `DROP/CREATE TABLE`, ideal for feeding directly into `npm run db:seed` after running migrations):

```bash
mysqldump -u root -p --no-create-info --single-transaction \
  --complete-insert dialectgo_bi > database/04_capstone_seed.sql
```

> **Windows PowerShell note:** Use `--result-file=database/04_capstone_seed.sql` instead of `>` to avoid UTF-16 encoding issues:
> ```powershell
> mysqldump -u root -p --no-create-info --single-transaction --complete-insert dialectgo_bi --result-file=database/04_capstone_seed.sql
> ```

### Option B — Export Directly from Supabase / CSVs

The repository includes an exporter script for the 6-table subset:

```bash
npm run db:export
# Equivalent to: node scripts/export-supabase-subset.mjs --out database/04_capstone_seed.sql
```

Or convert exported CSV files placed in `supabase-csvs/`:

```bash
node scripts/export-supabase-subset.mjs --from-csv ./supabase-csvs --out database/04_capstone_seed.sql
```

---

## 6. Create Database, Migrate, and Seed Automatically

### Step 6.1 — Create MySQL Accounts (`dialectgo_app` & `powerbi_reader`)

Open `database/02_users.sql`, replace the placeholder passwords (`CHANGE_ME_app_pw` and `CHANGE_ME_pbi_pw`), and execute it once via CLI:

```sql
CREATE USER IF NOT EXISTS 'dialectgo_app'@'localhost'
  IDENTIFIED BY 'your_app_password';
GRANT SELECT, INSERT, UPDATE, DELETE ON dialectgo_bi.* TO 'dialectgo_app'@'localhost';

CREATE USER IF NOT EXISTS 'dialectgo_app'@'127.0.0.1'
  IDENTIFIED BY 'your_app_password';
GRANT SELECT, INSERT, UPDATE, DELETE ON dialectgo_bi.* TO 'dialectgo_app'@'127.0.0.1';

CREATE USER IF NOT EXISTS 'powerbi_reader'@'%'
  IDENTIFIED BY 'your_powerbi_password';
GRANT SELECT ON dialectgo_bi.* TO 'powerbi_reader'@'%';

FLUSH PRIVILEGES;
```

Run from terminal:

**macOS / Linux:**
```bash
mysql -u root -p < database/02_users.sql
```

**Windows (PowerShell):**
```powershell
Get-Content database/02_users.sql -Raw | mysql -u root -p
```

*(Ensure `dialectgo_app` also has `CREATE` / `ALTER` privileges on `dialectgo_bi.*` if you run `npm run db:migrate` as `dialectgo_app`, or set `MIGRATION_DB_USER=root` and `MIGRATION_DB_PASSWORD=...` inside `api/.env`.)*

---

### Step 6.2 — Run Automated Migrations & Seeders (Recommended)

Once `api/.env` is configured and (optionally) `database/04_capstone_seed.sql` is placed in `database/`, run:

```bash
npm run db:migrate
npm run db:seed
```

What these commands do automatically:
1. **`npm run db:migrate`** (`node database/migrate.mjs`):
   - Runs `CREATE DATABASE IF NOT EXISTS dialectgo_bi CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;`
   - Tracks applied files in `schema_migrations`
   - Applies the 6 table migrations in `database/migrations/`:
     - `languages`
     - `profiles`
     - `dictionary_entries`
     - `dictionary_translations`
     - `dialect_submissions`
     - `dialect_corpus`
2. **`npm run db:seed`** (`node database/seed.mjs`):
   - Seeds core languages (`en`, `tl`, `ceb`) via `LanguageSeeder`
   - Automatically detects and imports `database/04_capstone_seed.sql` if present
   - Seeds or enables the default admin account via `AdminUserSeeder`

#### Other Useful Database Commands

| Command | Action |
| :--- | :--- |
| `npm run db:migrate:status` | List `[APPLIED]` vs `[PENDING]` migrations |
| `node database/seed.mjs --from-sql path/to/dump.sql` | Import any custom `.sql` dump file using the seeder runner |
| `npm run db:seed:demo` | Seed factory sample data if no Capstone dump is used |
| `npm run db:fresh` | Drop all tables, re-run all migrations, and re-seed from scratch |

#### Default Seeded Admin Credentials

| Email | Password | Env Override |
| :--- | :--- | :--- |
| `admin@dialectgo.com` | `Admin@123` | `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` |

---

### Step 6.3 — Alternative: Pure `mysql` CLI Import (Without Node Scripts)

If you prefer executing the SQL files directly through `mysql`:

```bash
# 1. Create schema & 6 tables
mysql -u root -p < database/01_schema.sql

# 2. Import exported dataset (optional, if you have a dump)
mysql -u root -p dialectgo_bi < database/04_capstone_seed.sql

# 3. Insert core languages & default admin account
mysql -u root -p dialectgo_bi < database/03_reference_seed.sql
```

*(On PowerShell, replace `< file.sql` with `Get-Content file.sql -Raw | mysql -u root -p ...`.)*

---

## 7. Power BI Desktop & ODBC Configuration

### Step 7.1 — Create the 64-Bit System DSN (`DialectGo_BI`)

Power BI connects reliably to local MySQL 8.x/9.x through a **64-bit System DSN**:

1. Download and install **MySQL Connector/ODBC (Windows 64-bit MSI)** (`https://dev.mysql.com/downloads/connector/odbc/`).
   - If prompted for a missing C++ runtime (`VCRUNTIME140_1.dll`), install **Microsoft Visual C++ Redistributable x64** (`vc_redist.x64.exe`) and retry.
2. Open **ODBC Data Sources (64-bit)** from the Windows Start Menu.
3. Go to the **System DSN** tab ➔ click **Add...**
4. Select **MySQL ODBC 8.4 Unicode Driver** (or **9.x Unicode Driver** — always choose **Unicode**, not ANSI) ➔ **Finish**.
5. Enter connection details:
   - **Data Source Name:** `DialectGo_BI`
   - **Description:** `DialectGo Local MySQL BI Source`
   - **TCP/IP Server:** `127.0.0.1` *(or a remote host IP if querying another machine)*
   - **Port:** `3306`
   - **User:** `powerbi_reader`
   - **Password:** `your_powerbi_password`
6. Click **Details >>** ➔ open the **SSL** tab:
   - Set **SSL Mode** to `PREFERRED` (or `DISABLED` on localhost)
   - Check **Get Server Public Key** *(required so MySQL 8.x/9.x `caching_sha2_password` authenticates without TLS errors)*
7. Click **Test** ➔ confirm **Connection Successful** ➔ select **Database:** `dialectgo_bi` ➔ click **OK**.

---

### Step 7.2 — Recommended Power BI Desktop Options

Open **Power BI Desktop** ➔ **File ➔ Options and settings ➔ Options**:

1. **Current File ➔ Data Load:**
   - Uncheck **Auto date/time** *(so an explicit `DimDate` calendar table drives all time intelligence)*
2. **Current File ➔ Regional Settings:**
   - Set **Locale for import** to **English (United States)** *(ensures `YYYY-MM-DD HH:MM:SS` dates parse cleanly)*
3. **Global ➔ Privacy** *(or when prompted on first connect)*:
   - Set the `DialectGo_BI` data source Privacy Level to **Organizational**.
4. **Global ➔ Security** *(optional)*:
   - Uncheck *"Require user approval for new native database queries"* if using custom SQL statements in ODBC/M queries.

---

### Step 7.3 — Import Full Tables or Specific Columns Automatically

Every query below runs in **Import mode**. Once configured and saved inside `powerbi/DialectGo_BI.pbix`, clicking **Home ➔ Refresh** automatically replays your exact table/column filters whenever the MySQL database updates.

#### Method A — Visual Selection via Power Query (`Choose Columns`)

1. Click **Get data** ➔ **More...** ➔ search **ODBC** ➔ **Connect**.
2. Select **Data source name (DSN): `DialectGo_BI`** ➔ click **OK**.
3. When prompted for credentials, pick **Database** on the left ➔ enter `powerbi_reader` + password ➔ **Connect**.
4. In **Navigator**, expand `dialectgo_bi` and check only the 6 BI tables:
   - `languages`
   - `profiles`
   - `dictionary_entries`
   - `dictionary_translations`
   - `dialect_submissions`
   - `dialect_corpus`
5. Click **Transform Data** *(do not click Load yet, so sensitive or unused columns stay out of the model)*.
6. For each table (for example, `profiles`), select **Home ➔ Choose Columns ➔ Choose Columns...**:
   - **Uncheck** excluded columns such as `email`, `password_hash`, and `updated_at`.
   - Keep only the columns needed for visuals (e.g., `id`, `username`, `first_name`, `last_name`, `province`, `city`, `role`, `is_disabled`, `streak_count`, `last_active_at`, `created_at`).
   - Repeat for any other table where you want a column subset (see [08 — Power BI Tables & ETL](./08-powerbi-tables-and-etl.md)).
7. Power Query records a `Removed Other Columns` step in **Applied Steps**. Click **Home ➔ Close & Apply**.

#### Method B — Custom SQL Statement at Import Time (`ODBC Advanced options`)

To tell MySQL to return **only specific columns** (or pre-joined fields) on every automatic refresh:

1. Go to **Get data** ➔ **ODBC** ➔ select **DSN: `DialectGo_BI`**.
2. Expand **Advanced options** and enter a SQL query under **SQL statement (optional)**:

   *Example 1 — Selected columns from `profiles` (omitting `email` and `password_hash`):*
   ```sql
   SELECT
     id,
     username,
     first_name,
     last_name,
     birth_date,
     province,
     city,
     role,
     is_disabled,
     streak_count,
     last_active_at,
     created_at
   FROM dialectgo_bi.profiles;
   ```

   *Example 2 — Selected columns from `dictionary_entries` joined with `languages`:*
   ```sql
   SELECT
     de.id,
     de.word_term,
     de.part_of_speech,
     de.definition,
     de.example_usage,
     de.origin,
     de.created_at,
     l.code AS language_code,
     l.name AS language_name
   FROM dialectgo_bi.dictionary_entries de
   LEFT JOIN dialectgo_bi.languages l
     ON l.id = de.language_id;
   ```

3. Click **OK** ➔ **Transform Data** (or **Load**). Every **Home ➔ Refresh** re-executes that exact SQL query automatically.

#### Method C — Reusable Power Query M (`Advanced Editor`)

In **Power Query Editor ➔ New Source ➔ Blank Query ➔ Advanced Editor**, paste:

```powerquery
let
    Source = Odbc.Query(
        "dsn=DialectGo_BI",
        "SELECT id, language_id, word_term, part_of_speech, origin, created_at FROM dialectgo_bi.dictionary_entries"
    )
in
    Source
```

Or use `Odbc.DataSource("dsn=DialectGo_BI", [HierarchicalNavigation=true])` as a single shared base query referenced by table queries (see [06 — Windows & Power BI Setup](./06-setup-windows-powerbi.md)).

---

### Step 7.4 — Refreshing Power BI After New `.sql` Imports

Whenever you pull a new `.sql` dump or add rows via the Web UI:

1. Re-import into local MySQL:
   ```bash
   # Either drop/recreate cleanly and re-seed:
   npm run db:fresh

   # Or import a specific .sql file directly:
   node database/seed.mjs --from-sql path/to/new_dump.sql
   ```
2. In Power BI Desktop, click **Home ➔ Refresh**.
   All tables, `Choose Columns` rules, SQL queries, DAX measures, and visuals update automatically.

---

## 8. Optional: Running the API/Web UI & Embedding Power BI

If you also want to run the backend API and React Admin UI locally alongside Power BI:

```bash
# Terminal 1 (API on http://localhost:5001)
npm run dev:api

# Terminal 2 (Web UI on http://localhost:5173)
npm run dev:web
```

To embed a published Power BI Service report inside the Web UI's **Power BI** tab:
1. Publish your `.pbix` from Power BI Desktop (**Home ➔ Publish**).
2. In Power BI Service, open the report ➔ **File ➔ Embed report ➔ Website or portal** and copy the iframe URL.
3. Paste it into `web/.env`:
   ```dotenv
   VITE_POWERBI_EMBED_URL=https://app.powerbi.com/reportEmbed?reportId=...
   ```
4. Restart Vite (`npm run dev:web`).

---

## 9. Troubleshooting

| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| `npm run db:migrate` fails with `Access denied` | `DB_USER` lacks `CREATE DATABASE` / DDL privileges | Grant privileges in MySQL or set `MIGRATION_DB_USER=root` and `MIGRATION_DB_PASSWORD=...` in `api/.env`. |
| `Authentication plugin 'caching_sha2_password' requires secure connection` | ODBC driver lacks TLS/RSA key retrieval for MySQL 8.x/9.x auth | In **ODBC Data Sources (64-bit)** ➔ `DialectGo_BI` ➔ **Details >>** ➔ **SSL**, set **SSL Mode** = `PREFERRED` and check **Get Server Public Key**. |
| `ODBC: The specified DSN contains an architecture mismatch` | 32-bit vs 64-bit Power BI / ODBC mismatch | Install **64-bit** MySQL Connector/ODBC and create the DSN in **ODBC Data Sources (64-bit)** matching 64-bit Power BI Desktop. |
| `Unknown column` error in custom ODBC SQL | Column name mismatch against `database/01_schema.sql` | Verify column names against `database/01_schema.sql` (e.g., `profiles` uses `username`, `first_name`, `last_name`; `dictionary_entries` uses `example_usage`). |
| `mysqldump` SQL file fails to import on Windows | PowerShell `>` wrote UTF-16LE encoding | Re-export with `--result-file=database/04_capstone_seed.sql` or convert to UTF-8 without BOM before running `npm run db:seed`. |
| Sensitive columns (`password_hash`, `email`) loaded into Power BI | Clicked **Load** instead of **Transform Data** | Go to **Home ➔ Transform data** ➔ select `profiles` ➔ **Home ➔ Choose Columns** ➔ uncheck unwanted columns ➔ **Close & Apply**. |
