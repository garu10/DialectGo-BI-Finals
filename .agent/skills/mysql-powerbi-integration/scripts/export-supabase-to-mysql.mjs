#!/usr/bin/env node
/**
 * Export or convert DialectGo's real Supabase database into a self-contained
 * MySQL 8.0+ .sql file (schema + real data, zero dummy records).
 *
 * Modes:
 *   1. Direct Supabase API Export (uses SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY):
 *      cd backend && node ../.agent/skills/mysql-powerbi-integration/scripts/export-supabase-to-mysql.mjs \
 *        --out ./exports/dialectgo_supabase_mysql.sql
 *
 *   2. Convert Supabase Dashboard CSV Exports (<table>.csv or <table>_rows.csv):
 *      cd backend && node ../.agent/skills/mysql-powerbi-integration/scripts/export-supabase-to-mysql.mjs \
 *        --from-csv ./supabase-csvs --out ./exports/dialectgo_supabase_mysql.sql
 *
 * Options:
 *   --out <path>        Output .sql file path (default: ./dialectgo_supabase_mysql.sql)
 *   --from-csv <dir>    Read exported Supabase CSV files from <dir> instead of calling Supabase API
 *   --db <name>         Target MySQL database name (default: dialectgo_bi)
 *   --env <path>        Path to .env file for Supabase credentials (default: backend/.env or ./.env)
 *   --batch <n>         Rows per INSERT statement (default: 100)
 *   --help              Show usage
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SKILL_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(SKILL_DIR, '../../..');
const SCHEMA_SQL_PATH = path.join(SKILL_DIR, 'references', 'mysql-schema.sql');
const DEFAULT_ADMIN_HASH = '$2b$10$29VZ05FShTHJJKPoadYMX.WO4JEudgUAEIP2CDGRYUC.gMbGTVbde'; // Admin@123

// Parent-first table export order so FKs align cleanly
const TABLES = [
  'languages',
  'profiles',
  'dictionary_entries',
  'dictionary_translations',
  'user_saved_words',
  'dialect_submissions',
  'submission_votes',
  'wiki_comments',
  'wiki_bookmarks',
  'dialect_corpus',
  'translation_history',
  'saved_translations',
  'user_feedback',
  'translation_reports',
  'user_recommended_translations',
  'search_history',
  'admin_notifications',
  'notifications',
];

// Known base columns in references/mysql-schema.sql (prevents redundant ALTERs)
const KNOWN_SCHEMA_COLUMNS = {
  languages: new Set(['id', 'code', 'name', 'region_group', 'primary_region', 'created_at']),
  profiles: new Set([
    'id', 'username', 'first_name', 'last_name', 'middle_name', 'email', 'birth_date',
    'address_line', 'country', 'province', 'city', 'preferred_language_code',
    'profile_avatar_url', 'password_hash', 'role', 'is_disabled', 'streak_count',
    'last_active_at', 'created_at',
  ]),
  dictionary_entries: new Set(['id', 'word_term', 'definition', 'part_of_speech', 'example_usage', 'language_id', 'created_at', 'updated_at']),
  dictionary_translations: new Set(['id', 'source_entry_id', 'target_entry_id', 'created_at']),
  user_saved_words: new Set(['id', 'user_id', 'dictionary_id', 'created_at']),
  dialect_submissions: new Set([
    'id', 'user_id', 'source_term', 'region', 'category', 'translation',
    'usage_example', 'sentiment_tag', 'type', 'status', 'upvotes', 'downvotes',
    'views', 'created_at',
  ]),
  submission_votes: new Set(['id', 'submission_id', 'user_id', 'vote_type', 'created_at']),
  wiki_comments: new Set(['id', 'submission_id', 'user_id', 'content', 'created_at']),
  wiki_bookmarks: new Set(['id', 'submission_id', 'user_id', 'created_at']),
  dialect_corpus: new Set([
    'id', 'source_text', 'dialect_translation', 'standard_term', 'sentiment_score',
    'weight', 'dialect', 'region', 'context_tag', 'status', 'part_of_speech', 'created_at',
  ]),
  translation_history: new Set(['id', 'user_id', 'source_text', 'translated_text', 'source_language_id', 'target_language_id', 'source_type', 'created_at']),
  saved_translations: new Set(['id', 'user_id', 'translation_id', 'created_at']),
  user_feedback: new Set(['id', 'translation_id', 'user_id', 'rating', 'comment', 'created_at']),
  translation_reports: new Set([
    'id', 'user_id', 'translation_id', 'source_text', 'translated_text', 'source_lang',
    'target_lang', 'target_dialect', 'breakdown', 'sentiment_analysis',
    'customization_params', 'customized_text', 'created_at',
  ]),
  user_recommended_translations: new Set([
    'id', 'user_id', 'source_text', 'user_translation', 'translated_text',
    'suggested_translation', 'source_language_id', 'target_language_id',
    'source_language', 'target_language', 'status', 'rejection_reason', 'created_at',
  ]),
  search_history: new Set(['id', 'user_id', 'search_term', 'created_at']),
  admin_notifications: new Set(['id', 'recipient_id', 'title', 'message', 'type', 'is_read', 'created_at']),
  notifications: new Set(['id', 'user_id', 'title', 'message', 'type', 'is_read', 'created_at']),
};

const BOOLEAN_COLUMNS = new Set(['is_disabled', 'is_read']);
const DATE_ONLY_COLUMNS = new Set(['birth_date']);
const DATETIME_COLUMNS = new Set(['created_at', 'updated_at', 'last_active_at', 'reviewed_at']);
const NUMERIC_COLUMNS = new Set([
  'id', 'language_id', 'source_entry_id', 'target_entry_id', 'dictionary_id',
  'submission_id', 'vote_type', 'upvotes', 'downvotes', 'views', 'streak_count',
  'sentiment_score', 'weight', 'source_language_id', 'target_language_id',
  'translation_id', 'rating', 'recipient_id_num',
]);
const NON_NULL_TEXT_COLUMNS = new Set([
  'id', 'code', 'name', 'word_term', 'source_term', 'translation', 'source_text',
  'translated_text', 'search_term', 'content', 'role', 'status', 'type', 'source_type',
]);
const NON_NULL_INT_ZERO_COLUMNS = new Set([
  'upvotes', 'downvotes', 'views', 'streak_count', 'is_disabled', 'is_read',
]);
const JSON_COLUMNS = new Set(['breakdown', 'sentiment_analysis', 'customization_params']);

function parseArgs(argv) {
  const opts = {
    out: path.resolve(process.cwd(), 'dialectgo_supabase_mysql.sql'),
    fromCsv: null,
    db: 'dialectgo_bi',
    envPath: null,
    batch: 100,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--out' && argv[i + 1]) opts.out = path.resolve(process.cwd(), argv[++i]);
    else if (arg === '--from-csv' && argv[i + 1]) opts.fromCsv = path.resolve(process.cwd(), argv[++i]);
    else if (arg === '--db' && argv[i + 1]) opts.db = argv[++i];
    else if (arg === '--env' && argv[i + 1]) opts.envPath = path.resolve(process.cwd(), argv[++i]);
    else if (arg === '--batch' && argv[i + 1]) opts.batch = Math.max(1, Number(argv[++i]) || 100);
  }
  return opts;
}

function getBackendRequire() {
  const candidates = [
    path.join(REPO_ROOT, 'backend', 'package.json'),
    path.join(process.cwd(), 'package.json'),
  ];
  for (const pkgPath of candidates) {
    if (fs.existsSync(pkgPath)) {
      return createRequire(pkgPath);
    }
  }
  return createRequire(import.meta.url);
}

/**
 * RFC-4180 compliant CSV parser supporting quoted commas, "" escapes, and
 * multiline quoted fields (e.g. definitions, translations, JSON columns).
 */
function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, '');
  const records = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      records.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      records.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    records.push(row);
  }

  const nonEmpty = records.filter((r) => !(r.length === 1 && r[0] === ''));
  if (nonEmpty.length === 0) return [];

  const headers = nonEmpty[0].map((h) => h.trim());
  return nonEmpty.slice(1).map((vals) => {
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = vals[c] !== undefined ? vals[c] : null;
    }
    return obj;
  });
}

function escapeSqlString(str) {
  return "'" + String(str)
    .replace(/\\/g, '\\\\')
    .replace(/\u0000/g, '\\0')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\x1a/g, '\\Z')
    .replace(/'/g, "\\'") + "'";
}

function formatMysqlDatetime(val) {
  if (val === null || val === undefined || val === '') return null;
  const s = String(val).trim();
  if (!s) return null;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) {
    // Fallback regex for Postgres timestamps like "2026-10-15 08:23:11.452+00"
    const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})/.exec(s);
    return m ? `${m[1]} ${m[2]}` : null;
  }
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

function formatMysqlDate(val) {
  if (val === null || val === undefined || val === '') return null;
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(val).trim());
  return m ? m[1] : null;
}

function toSqlLiteral(col, rawVal) {
  if (rawVal === null || rawVal === undefined) {
    if (NON_NULL_INT_ZERO_COLUMNS.has(col)) return '0';
    if (NON_NULL_TEXT_COLUMNS.has(col)) return "''";
    return 'NULL';
  }

  if (typeof rawVal === 'string') {
    const trimmed = rawVal.trim();
    if (trimmed === '' || trimmed.toUpperCase() === 'NULL') {
      if (NON_NULL_INT_ZERO_COLUMNS.has(col)) return '0';
      if (NON_NULL_TEXT_COLUMNS.has(col)) return "''";
      return 'NULL';
    }
  }

  if (BOOLEAN_COLUMNS.has(col)) {
    const low = String(rawVal).trim().toLowerCase();
    return low === '1' || low === 'true' || low === 't' || low === 'yes' ? '1' : '0';
  }

  if (DATE_ONLY_COLUMNS.has(col)) {
    const d = formatMysqlDate(rawVal);
    return d ? escapeSqlString(d) : 'NULL';
  }

  if (DATETIME_COLUMNS.has(col)) {
    const dt = formatMysqlDatetime(rawVal);
    return dt ? escapeSqlString(dt) : 'NULL';
  }

  if (JSON_COLUMNS.has(col)) {
    if (typeof rawVal === 'object') {
      return escapeSqlString(JSON.stringify(rawVal));
    }
    const s = String(rawVal).trim();
    try {
      JSON.parse(s);
      return escapeSqlString(s);
    } catch {
      return escapeSqlString(JSON.stringify(s));
    }
  }

  if (NUMERIC_COLUMNS.has(col)) {
    const num = Number(rawVal);
    if (Number.isFinite(num)) return String(num);
    // Preserve UUID strings (e.g. profiles.id, translation_reports.id) instead of turning them into NULL
    return escapeSqlString(String(rawVal));
  }

  if (typeof rawVal === 'boolean') {
    return rawVal ? '1' : '0';
  }

  if (typeof rawVal === 'number') {
    return Number.isFinite(rawVal) ? String(rawVal) : 'NULL';
  }

  if (typeof rawVal === 'object') {
    return escapeSqlString(JSON.stringify(rawVal));
  }

  return escapeSqlString(String(rawVal));
}

function sanitizeColumnName(name) {
  return String(name).replace(/[^a-zA-Z0-9_]/g, '');
}

async function fetchRowsFromSupabase(requireFn, envPath) {
  const dotenv = requireFn('dotenv');
  const { createClient } = requireFn('@supabase/supabase-js');

  const resolvedEnv = envPath
    || (fs.existsSync(path.join(process.cwd(), '.env')) ? path.join(process.cwd(), '.env') : path.join(REPO_ROOT, 'backend', '.env'));

  if (fs.existsSync(resolvedEnv)) {
    dotenv.config({ path: resolvedEnv });
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      `Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY (checked ${resolvedEnv}). ` +
      'Provide them in backend/.env or pass --from-csv <dir> to convert exported Supabase CSV files.'
    );
  }

  const supabaseAdmin = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Fetch auth.users emails so profiles.email is always populated for local MySQL login
  const authEmailMap = new Map();
  try {
    let page = 1;
    while (true) {
      const { data: authData, error: authErr } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
      if (authErr || !authData?.users?.length) break;
      for (const u of authData.users) {
        if (u.id && u.email) authEmailMap.set(u.id, u.email);
      }
      if (authData.users.length < 1000) break;
      page++;
    }
  } catch (err) {
    console.warn('[warn] Could not list auth.users emails:', err.message);
  }

  const tableData = {};
  for (const table of TABLES) {
    const allRows = [];
    const pageSize = 1000;
    let offset = 0;

    while (true) {
      const { data, error } = await supabaseAdmin
        .from(table)
        .select('*')
        .range(offset, offset + pageSize - 1);

      if (error) {
        console.warn(`[skip] ${table}: ${error.message}`);
        break;
      }
      if (!data || data.length === 0) break;

      allRows.push(...data);
      if (data.length < pageSize) break;
      offset += pageSize;
    }

    if (table === 'profiles' && allRows.length > 0) {
      for (const row of allRows) {
        if (!row.email && authEmailMap.has(row.id)) {
          row.email = authEmailMap.get(row.id);
        }
      }
    }

    tableData[table] = allRows;
    console.log(`[supabase] ${table}: ${allRows.length} rows`);
  }

  return tableData;
}

function readRowsFromCsvDir(csvDir) {
  if (!fs.existsSync(csvDir)) {
    throw new Error(`CSV directory not found: ${csvDir}`);
  }
  const tableData = {};
  for (const table of TABLES) {
    const candidates = [
      path.join(csvDir, `${table}.csv`),
      path.join(csvDir, `${table}_rows.csv`),
    ];
    const file = candidates.find((p) => fs.existsSync(p));
    if (!file) {
      tableData[table] = [];
      continue;
    }
    const raw = fs.readFileSync(file, 'utf8');
    const rows = parseCsv(raw);
    tableData[table] = rows;
    console.log(`[csv] ${path.basename(file)} -> ${table}: ${rows.length} rows`);
  }
  return tableData;
}

function ensureAdminPasswords(rows, requireFn) {
  if (!rows || rows.length === 0) return rows;
  let localHash = DEFAULT_ADMIN_HASH;
  const localPassword = process.env.LOCAL_ADMIN_PASSWORD || 'Admin@123';
  try {
    const bcrypt = requireFn('bcryptjs');
    localHash = bcrypt.hashSync(localPassword, 10);
  } catch {
    // Fall back to default Admin@123 bcrypt hash if bcryptjs is unavailable
  }

  return rows.map((row) => ({
    ...row,
    password_hash: row.password_hash && String(row.password_hash).trim() ? row.password_hash : localHash,
  }));
}

function generateSqlDump({ tableData, dbName, batchSize, requireFn }) {
  let schemaSql = fs.readFileSync(SCHEMA_SQL_PATH, 'utf8');
  if (dbName !== 'dialectgo_bi') {
    schemaSql = schemaSql
      .replace(/CREATE DATABASE IF NOT EXISTS dialectgo_bi/g, `CREATE DATABASE IF NOT EXISTS \`${dbName}\``)
      .replace(/USE dialectgo_bi;/g, `USE \`${dbName}\`;`);
  }

  const chunks = [
    `-- Generated by export-supabase-to-mysql.mjs on ${new Date().toISOString()}`,
    schemaSql.trim(),
    '',
    `USE \`${dbName}\`;`,
    'SET FOREIGN_KEY_CHECKS = 0;',
    'SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";',
    '',
  ];

  let totalRows = 0;

  for (const table of TABLES) {
    let rows = tableData[table] || [];
    if (rows.length === 0) continue;

    if (table === 'profiles') {
      rows = ensureAdminPasswords(rows, requireFn);
    }

    // Collect union of columns across all rows
    const colSet = new Set();
    for (const r of rows) {
      for (const k of Object.keys(r)) {
        const cleanCol = sanitizeColumnName(k);
        if (cleanCol) colSet.add(cleanCol);
      }
    }
    const cols = [...colSet];
    const known = KNOWN_SCHEMA_COLUMNS[table] || new Set();

    // Emit valid MySQL 8.0 ALTER TABLE for any extra Supabase columns not in base DDL
    const extraCols = cols.filter((c) => !known.has(c));
    if (extraCols.length > 0) {
      chunks.push(`-- Additional Supabase columns detected on ${table}`);
      for (const ec of extraCols) {
        chunks.push(`ALTER TABLE \`${table}\` ADD COLUMN \`${ec}\` TEXT NULL;`);
      }
    }

    const colListSql = cols.map((c) => `\`${c}\``).join(', ');
    const updateCols = cols.filter((c) => c !== 'id');
    const updateSql = updateCols.length > 0
      ? updateCols.map((c) => `\`${c}\` = VALUES(\`${c}\`)`).join(', ')
      : `\`${cols[0]}\` = VALUES(\`${cols[0]}\`)`;

    chunks.push(`-- ─── Data for ${table} (${rows.length} rows) ───`);
    for (let i = 0; i < rows.length; i += batchSize) {
      const slice = rows.slice(i, i + batchSize);
      const valuesSql = slice
        .map((r) => `(${cols.map((c) => toSqlLiteral(c, r[c])).join(', ')})`)
        .join(',\n  ');

      chunks.push(
        `INSERT INTO \`${table}\` (${colListSql}) VALUES\n  ${valuesSql}\nON DUPLICATE KEY UPDATE ${updateSql};`
      );
    }
    chunks.push('');
    totalRows += rows.length;
  }

  chunks.push('SET FOREIGN_KEY_CHECKS = 1;');
  chunks.push(`-- Export complete: ${totalRows} total rows across DialectGo tables.`);
  chunks.push('');

  return { sql: chunks.join('\n'), totalRows };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(`Usage:
  node export-supabase-to-mysql.mjs [--out <file.sql>] [--from-csv <dir>] [--db <name>] [--env <path>] [--batch <n>]
`);
    process.exit(0);
  }

  const requireFn = getBackendRequire();
  const tableData = opts.fromCsv
    ? readRowsFromCsvDir(opts.fromCsv)
    : await fetchRowsFromSupabase(requireFn, opts.envPath);

  const { sql, totalRows } = generateSqlDump({
    tableData,
    dbName: opts.db,
    batchSize: opts.batch,
    requireFn,
  });

  fs.mkdirSync(path.dirname(opts.out), { recursive: true });
  fs.writeFileSync(opts.out, sql, 'utf8');
  console.log(`\nWrote ${totalRows} real rows + MySQL schema to:\n  ${opts.out}`);
}

main().catch((err) => {
  console.error('Export failed:', err.message);
  process.exit(1);
});
