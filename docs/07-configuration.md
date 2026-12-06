# 07 — Configuration Reference

This file lists every setting, port, account, and environment variable in one place.

---

## 1. Ports & Hosts

| Service | Machine | Bind | Port | Who connects |
| :--- | :--- | :--- | :---: | :--- |
| MySQL 8.4 | Mac | `0.0.0.0` | 3306 | API (localhost), Power BI (LAN) |
| Express API | Mac | `0.0.0.0` | 5001 | Vite proxy, optional LAN browsers |
| Vite dev server | Mac | `--host` | 5173 | Browsers (Mac and Windows) |
| Power BI Desktop | Windows | — | — | Outbound to `<Mac-IP>:3306` |

> [!NOTE]
> Port **5001** was kept from the Capstone backend. On macOS, port 5000 is taken by AirPlay Receiver.

---

## 2. MySQL Accounts

| Account | Host | Privileges | Used by |
| :--- | :--- | :--- | :--- |
| `root` | `localhost` | ALL | Humans only (schema changes, backups) |
| `dialectgo_app` | `localhost` | `SELECT, INSERT, UPDATE, DELETE` on `dialectgo_bi.*` | `api/` |
| `powerbi_reader` | `%` *(or `192.168.1.%` / `172.20.10.%`)* | `SELECT` on `dialectgo_bi.*` | Power BI ODBC DSN |

Restricting `powerbi_reader` to one subnet is safer, but it breaks when you change networks. With `%`, rely on a strong password plus the Mac firewall. Do not use `root` from Power BI.

---

## 3. MySQL Server (`/opt/homebrew/etc/my.cnf`)

```ini
[mysqld]
bind-address = 0.0.0.0
mysqlx-bind-address = 127.0.0.1
default-time-zone = '+08:00'
character-set-server = utf8mb4
collation-server = utf8mb4_0900_ai_ci
sql_mode = STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION
```

Strict mode makes MySQL **reject** bad data (over-length strings, invalid dates) instead of silently truncating it. This supports the brief's "data integrity and consistency" requirement.

---

## 4. API Environment — `api/.env.example`

```dotenv
# ── Server ───────────────────────────────
NODE_ENV=development
PORT=5001
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
LOG_LEVEL=info

# ── MySQL ────────────────────────────────
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=dialectgo_app
DB_PASSWORD=CHANGE_ME_app_pw
DB_NAME=dialectgo_bi
DB_CONNECTION_LIMIT=10

# ── Auth ─────────────────────────────────
JWT_SECRET=generate_with_openssl_rand_hex_32
JWT_EXPIRES_IN=8h
LOGIN_RATE_LIMIT_MAX=5
LOGIN_RATE_LIMIT_WINDOW_MIN=15
```

Generate a secret with `openssl rand -hex 32`.

### `api/src/config/env.js` (fail-fast, frozen)

```js
import 'dotenv/config';
import Joi from 'joi';

const schema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().port().default(5001),
  ALLOWED_ORIGINS: Joi.string().required(),
  LOG_LEVEL: Joi.string().valid('fatal','error','warn','info','debug','trace').default('info'),
  DB_HOST: Joi.string().required(),
  DB_PORT: Joi.number().port().default(3306),
  DB_USER: Joi.string().required(),
  DB_PASSWORD: Joi.string().allow('').required(),
  DB_NAME: Joi.string().required(),
  DB_CONNECTION_LIMIT: Joi.number().integer().min(1).default(10),
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().default('8h'),
  LOGIN_RATE_LIMIT_MAX: Joi.number().integer().default(5),
  LOGIN_RATE_LIMIT_WINDOW_MIN: Joi.number().integer().default(15),
}).unknown(true);

const { value, error } = schema.validate(process.env, { abortEarly: false });
if (error) throw new Error(`Config validation error: ${error.message}`);

export const env = Object.freeze({
  ...value,
  ALLOWED_ORIGINS: value.ALLOWED_ORIGINS.split(',').map((o) => o.trim()),
});
```

### `api/src/config/db.js` (single pool)

```js
import mysql from 'mysql2/promise';
import { env } from './env.js';

export const pool = mysql.createPool({
  host: env.DB_HOST, port: env.DB_PORT, user: env.DB_USER,
  password: env.DB_PASSWORD, database: env.DB_NAME,
  connectionLimit: env.DB_CONNECTION_LIMIT,
  waitForConnections: true, dateStrings: true, timezone: '+08:00',
  charset: 'utf8mb4',
});

export const pingDb = async () => { await pool.query('SELECT 1'); };
```

---

## 5. Web Environment — `web/.env.example`

```dotenv
# Leave empty to use the Vite /api proxy (recommended for local dev)
VITE_API_BASE_URL=
# Power BI Service: File ➔ Embed report ➔ Website or portal (optional)
VITE_POWERBI_EMBED_URL=https://app.powerbi.com/reportEmbed?reportId=<id>&autoAuth=true&ctid=<tenant>&navContentPaneEnabled=false&filterPaneEnabled=false
```

> [!CAUTION]
> Every `VITE_*` variable is bundled into public JavaScript. Never put secrets in `web/.env`. The archived `archive/capstone/admin/.env` contains a Supabase service-role key, so do **not** copy that file.

---

## 6. Root `.gitignore` (Add Before the First Commit)

```gitignore
node_modules/
dist/
.env
.env.*
!.env.example
*.log
.DS_Store
# generated data with PII
database/04_capstone_seed.sql
database/*backup*.sql
# Archived Capstone reference snapshot (contains secrets & node_modules)
archive/
# Power BI temp
powerbi/*.pbix.bak
~$*.pbix
```

> [!WARNING]
> `archive/capstone/` (which holds `backend/.env`, `admin/.env`, and `gcp-key.json`) is excluded by the root `.gitignore`. Double-check `git status` before committing so no credentials are ever tracked.

---

## 7. Power BI File Settings (Per `.pbix`)

| Setting | Value | Why |
| :--- | :--- | :--- |
| Data load ➔ Auto date/time | **Off** | Use the marked `DimDate` instead of hidden date tables |
| Data load ➔ Autodetect relationships | **Off** | Relationships are designed by hand ([09](./09-powerbi-data-model-and-dax.md)) |
| Regional settings ➔ Locale | English (Philippines) | Dates and number formats |
| Privacy level (data source) | Organizational | Allows merges across queries |
| Report settings ➔ *Persistent filters* | Off | Every session starts clean |
| Canvas | 16:9, 1280 × 720 | Consistent layout grid ([10](./10-visual-design-plan.md)) |
| Theme | `powerbi/DialectGo_Theme.json` | Brand consistency with the Web UI |

