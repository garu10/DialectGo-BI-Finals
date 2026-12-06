# 05 — Setup Guide: MacBook (MySQL + API + Web UI)

The MacBook hosts everything except Power BI. Follow these steps in order. Allow about 45 minutes the first time.

---

## 1. Prerequisites

| Tool | Version | Install |
| :--- | :--- | :--- |
| Homebrew | latest | https://brew.sh |
| Node.js | **22 LTS** (Vite 8 needs Node ≥ 20.19) | `brew install node@22`, or use `nvm` |
| MySQL Server | **8.4 LTS** | `brew install mysql@8.4` |
| MySQL Workbench *(optional GUI)* | 8.x | `brew install --cask mysqlworkbench` |
| Git | any | Comes with the Xcode CLT |

> [!NOTE]
> Use `mysql@8.4` (LTS), not plain `mysql`. Homebrew's `mysql` formula is the 9.x innovation track. 8.4 is what the MySQL ODBC/Connector docs and most tutorials target. **DBngin** (free GUI) is an acceptable alternative. If you use it, still apply § 3 to its config file.

```bash
node -v      # v22.x
brew install mysql@8.4
echo 'export PATH="/opt/homebrew/opt/mysql@8.4/bin:$PATH"' >> ~/.zshrc && source ~/.zshrc
mysql --version
```

---

## 2. Start and Secure MySQL

```bash
brew services start mysql@8.4
mysql_secure_installation     # set a root password, remove anonymous users, disallow remote root
mysql -u root -p -e "SELECT VERSION();"
```

---

## 3. Allow LAN Connections (Required for the Windows Power BI Laptop)

By default Homebrew MySQL listens only on `127.0.0.1`, so the Windows laptop cannot reach it.

1. Open the config file (Apple Silicon path; Intel Macs use `/usr/local/etc/my.cnf`):

   ```bash
   open -e /opt/homebrew/etc/my.cnf
   ```

2. Set these values under `[mysqld]`:

   ```ini
   [mysqld]
   bind-address = 0.0.0.0
   mysqlx-bind-address = 127.0.0.1
   default-time-zone = '+08:00'
   character-set-server = utf8mb4
   collation-server = utf8mb4_0900_ai_ci
   ```

3. Restart and confirm it listens on all interfaces:

   ```bash
   brew services restart mysql@8.4
   lsof -nP -iTCP:3306 -sTCP:LISTEN     # expect *:3306
   ```

4. **macOS Firewall:** go to **System Settings ➔ Network ➔ Firewall**. If the firewall is on, open **Options…**, click **+**, add `/opt/homebrew/opt/mysql@8.4/bin/mysqld`, and set it to *Allow incoming connections*. macOS may also show an "Allow incoming connections?" prompt the first time. Click **Allow**.

5. Note the Mac's LAN IP. The Windows laptop needs it:

   ```bash
   ipconfig getifaddr en0      # e.g. 192.168.1.53 (Wi-Fi)
   ```

> [!TIP]
> School and campus Wi-Fi often blocks device-to-device traffic (client isolation). For the build week and the presentation, put **both laptops on the same phone hotspot or home router**. On an iPhone hotspot, the Mac IP usually looks like `172.20.10.x`.

---

## 4. Create the Database, Accounts, and Seed Data

From the repository root (see [03-database-design.md](./03-database-design.md) for the schema and seeding details):

**Option A — Using the Node Migration & Seeder CLI (recommended after configuring `api/.env`):**

```bash
npm run db:migrate                                                           # applies database/migrations/*.sql
npm run db:export                                                            # optional: export 9 tables from Supabase into 04_capstone_seed.sql
npm run db:seed                                                              # seeds languages + admin (+ 04_capstone_seed.sql if present)
# or reset cleanly at any time:
npm run db:fresh                                                             # drops tables, re-migrates, and re-seeds
```

**Option B — Direct SQL via MySQL CLI / MySQL Workbench:**

```bash
mysql -u root -p < database/01_schema.sql
mysql -u root -p < database/02_users.sql                 # edit the CHANGE_ME passwords first
node scripts/export-supabase-subset.mjs --out database/04_capstone_seed.sql   # exports 9 tables; reads archive/capstone/backend/.env
mysql -u root -p dialectgo_bi < database/04_capstone_seed.sql
mysql -u root -p dialectgo_bi < database/03_reference_seed.sql
```

Verify the seed with the queries in [03 § 8](./03-database-design.md#8-verification-queries). Also confirm that the read-only user works over the network interface, not just localhost:

```bash
mysql -h $(ipconfig getifaddr en0) -u powerbi_reader -p -e "SELECT COUNT(*) FROM dialectgo_bi.translation_history;"
```

---

## 5. API (`api/`)

```bash
cd api
npm install
cp .env.example .env          # fill in values, see 07-configuration.md
npm run dev                   # node --watch src/server.js → http://localhost:5001
curl http://localhost:5001/api/health     # {"success":true,"db":"up"}
npm test                      # Jest + Supertest
```

---

## 6. Web UI (`web/`)

```bash
cd web
npm install
cp .env.example .env          # VITE_POWERBI_EMBED_URL (optional at first)
npm run dev -- --host         # http://localhost:5173 (and http://<Mac-IP>:5173 for teammates)
```

`vite.config.js` proxies `/api` to the API, so the browser never needs CORS for local use:

```js
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:5001' } },
});
```

Log in with the admin account from [03 § 7.2](./03-database-design.md#72-reference-seed--database03_reference_seedsql).

---

## 7. Daily Start/Stop Routine

```bash
brew services start mysql@8.4                 # usually already running at login
(cd api && npm run dev)                       # terminal 1
(cd web && npm run dev -- --host)             # terminal 2
caffeinate -dis                               # terminal 3: keep the Mac awake during long Power BI refreshes and the demo
```

Stop with `Ctrl+C` in each terminal. Run `brew services stop mysql@8.4` to stop MySQL.

---

## 8. Backup Before the Presentation

```bash
mysqldump -u root -p --routines --single-transaction dialectgo_bi > ~/dialectgo_bi_backup_$(date +%Y%m%d).sql
```

Restore with `mysql -u root -p dialectgo_bi < file.sql`. Take a backup **after** entering your demo data and **before** rehearsing deletes.

---

## 9. Troubleshooting (Mac)

| Symptom | Fix |
| :--- | :--- |
| `ERROR 2002 Can't connect through socket` | MySQL is not running: `brew services restart mysql@8.4`, then `brew services list` |
| `lsof` shows `127.0.0.1:3306` | `bind-address` is not applied. Check you edited the right `my.cnf` (`mysql --help \| grep my.cnf`), then restart. |
| API boot fails "Config validation error" | A required `.env` key is missing (fail-fast). Read the message, add the key. |
| API `ER_ACCESS_DENIED_ERROR` | Wrong `DB_USER`/`DB_PASSWORD`, or the `dialectgo_app@localhost` grant is missing |
| Web UI shows 404 on `/api/...` | The API is not running, or the Vite proxy target or port is wrong |
| Login always fails | `password_hash` was not set for the admin, or `role` ≠ `admin` |
| Import fails on a `CHECK` | Fix the value mapping in the export script (see [03 § 5 warning](./03-database-design.md#5-ddl--database01_schemasql)) |

