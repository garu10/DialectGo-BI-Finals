#!/usr/bin/env node
/**
 * Export or convert DialectGo's 6-table BI subset from Supabase into a MySQL 8.4
 * seed file (`database/04_capstone_seed.sql`), preserving real data with Manila (UTC+8) timestamps.
 *
 * Usage:
 *   1. Direct Supabase API export:
 *      node scripts/export-supabase-subset.mjs --out database/04_capstone_seed.sql
 *
 *   2. Convert Supabase Dashboard CSV exports:
 *      node scripts/export-supabase-subset.mjs --from-csv ./supabase-csvs --out database/04_capstone_seed.sql
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

// Parent-first export order matching database/01_schema.sql
const TABLES = [
  'languages',
  'profiles',
  'dictionary_entries',
  'dictionary_translations',
  'dialect_submissions',
  'dialect_corpus',
];

const TABLE_COLUMNS = {
  languages: ['id', 'code', 'name', 'region_group', 'primary_region', 'is_active', 'created_at'],
  profiles: [
    'id', 'username', 'first_name', 'last_name', 'email', 'birth_date',
    'province', 'city', 'role', 'is_disabled', 'streak_count',
    'last_active_at', 'password_hash', 'created_at',
  ],
  dictionary_entries: [
    'id', 'word_term', 'definition', 'part_of_speech', 'example_usage',
    'language_id', 'origin', 'created_at',
  ],
  dictionary_translations: [
    'id', 'source_entry_id', 'target_entry_id', 'context_note', 'origin', 'created_at',
  ],
  dialect_submissions: [
    'id', 'user_id', 'language_id', 'source_term', 'translation', 'region',
    'category', 'type', 'usage_example', 'sentiment_tag', 'status',
    'upvotes', 'views', 'origin', 'created_at',
  ],
  dialect_corpus: [
    'id', 'language_id', 'source_text', 'dialect_translation', 'standard_term',
    'dialect', 'region', 'part_of_speech', 'context_tag', 'sentiment_score',
    'weight', 'status', 'origin', 'created_at',
  ],
};

const BOOLEAN_COLUMNS = new Set(['is_disabled', 'is_active']);
const DATE_ONLY_COLUMNS = new Set(['birth_date']);
const DATETIME_COLUMNS = new Set(['created_at', 'last_active_at', 'reviewed_at']);
const NUMERIC_COLUMNS = new Set([
  'id', 'language_id', 'source_entry_id', 'target_entry_id', 'upvotes', 'views',
  'streak_count', 'sentiment_score', 'weight', 'source_language_id',
  'target_language_id', 'translation_id', 'rating',
]);
const NON_NULL_TEXT_COLUMNS = new Set([
  'id', 'code', 'name', 'word_term', 'source_term', 'translation', 'source_text',
  'translated_text', 'suggested_translation', 'dialect', 'role', 'status',
  'type', 'source_type', 'origin', 'feedback_source',
]);
const NON_NULL_INT_ZERO_COLUMNS = new Set(['upvotes', 'views', 'streak_count', 'is_disabled']);

function parseArgs(argv) {
  const opts = {
    out: path.join(REPO_ROOT, 'database', '04_capstone_seed.sql'),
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

function getRequire() {
  const candidates = [
    path.join(REPO_ROOT, 'archive', 'capstone', 'backend', 'package.json'),
    path.join(REPO_ROOT, 'api', 'package.json'),
    path.join(REPO_ROOT, 'package.json'),
  ];
  for (const pkg of candidates) {
    const modDir = path.join(path.dirname(pkg), 'node_modules', '@supabase', 'supabase-js');
    if (fs.existsSync(pkg) && fs.existsSync(modDir)) return createRequire(pkg);
  }
  for (const pkg of candidates) {
    if (fs.existsSync(pkg)) return createRequire(pkg);
  }
  return createRequire(import.meta.url);
}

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
    if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\r' && next === '\n') { row.push(cell); records.push(row); row = []; cell = ''; i++; }
    else if (ch === '\n' || ch === '\r') { row.push(cell); records.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell.length > 0 || row.length > 0) { row.push(cell); records.push(row); }
  const nonEmpty = records.filter((r) => !(r.length === 1 && r[0] === ''));
  if (nonEmpty.length === 0) return [];
  const headers = nonEmpty[0].map((h) => h.trim());
  return nonEmpty.slice(1).map((vals) => {
    const obj = {};
    for (let c = 0; c < headers.length; c++) obj[headers[c]] = vals[c] !== undefined ? vals[c] : null;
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

// Convert UTC / ISO timestamps into Asia/Manila (UTC+8) MySQL DATETIME
function formatManilaDatetime(val) {
  if (val === null || val === undefined || val === '') return null;
  const s = String(val).trim();
  if (!s) return null;
  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) {
    const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})/.exec(s);
    return m ? `${m[1]} ${m[2]}` : null;
  }
  const manila = new Date(parsed.getTime() + 8 * 60 * 60 * 1000);
  return manila.toISOString().slice(0, 19).replace('T', ' ');
}

function formatMysqlDate(val) {
  if (val === null || val === undefined || val === '') return null;
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(val).trim());
  return m ? m[1] : null;
}

function toSqlLiteral(col, rawVal) {
  if (rawVal === null || rawVal === undefined || (typeof rawVal === 'string' && (rawVal.trim() === '' || rawVal.trim().toUpperCase() === 'NULL'))) {
    if (NON_NULL_INT_ZERO_COLUMNS.has(col)) return '0';
    if (col === 'is_active') return '1';
    if (NON_NULL_TEXT_COLUMNS.has(col)) return "''";
    return 'NULL';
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
    const dt = formatManilaDatetime(rawVal);
    return dt ? escapeSqlString(dt) : 'NULL';
  }
  if (NUMERIC_COLUMNS.has(col)) {
    const num = Number(rawVal);
    if (Number.isFinite(num)) return String(num);
    return escapeSqlString(String(rawVal));
  }
  if (typeof rawVal === 'boolean') return rawVal ? '1' : '0';
  if (typeof rawVal === 'number') return Number.isFinite(rawVal) ? String(rawVal) : 'NULL';
  return escapeSqlString(String(rawVal));
}

function transformRow(table, raw) {
  const row = { ...raw };
  if (table === 'languages') {
    row.is_active = row.is_active ?? 1;
  } else if (table === 'profiles') {
    const role = String(row.role || 'user').trim().toLowerCase();
    row.role = ['user', 'guest', 'admin'].includes(role) ? role : 'user';
  } else if (table === 'dictionary_entries') {
    row.origin = 'capstone_import';
    row.created_at = null; // Capstone table lacked created_at
  } else if (table === 'dictionary_translations') {
    row.origin = 'capstone_import';
    row.context_note = row.context_note ?? null;
  } else if (table === 'dialect_submissions') {
    row.origin = 'capstone_import';
    row.language_id = row.language_id ?? null;
    const status = String(row.status || 'pending').trim().toLowerCase();
    row.status = ['pending', 'verified', 'rejected'].includes(status) ? status : 'pending';
  } else if (table === 'dialect_corpus') {
    row.origin = 'capstone_import';
    row.language_id = row.language_id ?? null;
    row.dialect = String(row.dialect || 'General Tagalog').trim();
    const status = String(row.status || 'validated').trim().toLowerCase();
    row.status = ['validated', 'draft', 'archived'].includes(status) ? status : 'validated';
    row.sentiment_score = Number.isFinite(Number(row.sentiment_score)) ? Number(row.sentiment_score) : 0;
    row.weight = Number.isFinite(Number(row.weight)) ? Number(row.weight) : 1;
  } else if (table === 'translation_history') {
    row.origin = 'capstone_import';
    const rawType = String(row.source_type || 'text').trim().toLowerCase();
    const typeMap = { camera: 'image', ocr: 'image', doc: 'document', pdf: 'document', speech: 'voice' };
    const mapped = typeMap[rawType] || rawType;
    row.source_type = ['text', 'voice', 'audio', 'image', 'document'].includes(mapped) ? mapped : 'text';
  } else if (table === 'user_feedback') {
    row.feedback_source = 'user';
    row.issue_category = null;
  } else if (table === 'user_recommended_translations') {
    row.origin = 'capstone_import';
    row.suggested_translation = row.user_translation || row.suggested_translation || row.translated_text || '';
    const status = String(row.status || 'pending').trim().toLowerCase();
    row.status = ['pending', 'approved', 'rejected'].includes(status) ? status : 'pending';
  }
  return row;
}

async function fetchFromSupabase(requireFn, envPath) {
  const dotenv = requireFn('dotenv');
  const { createClient } = requireFn('@supabase/supabase-js');

  const resolvedEnv = envPath
    || [
      path.join(REPO_ROOT, 'archive', 'capstone', 'backend', '.env'),
      path.join(REPO_ROOT, '.env'),
    ].find((p) => fs.existsSync(p));

  if (resolvedEnv && fs.existsSync(resolvedEnv)) dotenv.config({ path: resolvedEnv });

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Pass --env <path> or --from-csv <dir>.');
  }

  const supabaseAdmin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const authEmailMap = new Map();
  try {
    let page = 1;
    while (true) {
      const { data: authData, error: authErr } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
      if (authErr || !authData?.users?.length) break;
      for (const u of authData.users) if (u.id && u.email) authEmailMap.set(u.id, u.email);
      if (authData.users.length < 1000) break;
      page++;
    }
  } catch (err) {
    console.warn('[warn] Could not list auth.users:', err.message);
  }

  const tableData = {};
  for (const table of TABLES) {
    const rows = [];
    let offset = 0;
    while (true) {
      const { data, error } = await supabaseAdmin.from(table).select('*').range(offset, offset + 999);
      if (error) { console.warn(`[skip] ${table}: ${error.message}`); break; }
      if (!data?.length) break;
      rows.push(...data);
      if (data.length < 1000) break;
      offset += 1000;
    }
    if (table === 'profiles') {
      for (const r of rows) if (!r.email && authEmailMap.has(r.id)) r.email = authEmailMap.get(r.id);
    }
    tableData[table] = rows;
    console.log(`[supabase] ${table}: ${rows.length} rows`);
  }
  return tableData;
}

function readFromCsvDir(csvDir) {
  if (!fs.existsSync(csvDir)) throw new Error(`CSV directory not found: ${csvDir}`);
  const tableData = {};
  for (const table of TABLES) {
    const file = [path.join(csvDir, `${table}.csv`), path.join(csvDir, `${table}_rows.csv`)].find((p) => fs.existsSync(p));
    if (!file) { tableData[table] = []; continue; }
    const rows = parseCsv(fs.readFileSync(file, 'utf8'));
    tableData[table] = rows;
    console.log(`[csv] ${path.basename(file)} -> ${table}: ${rows.length} rows`);
  }
  return tableData;
}

function buildSql({ tableData, dbName, batchSize }) {
  const chunks = [
    `-- Generated by scripts/export-supabase-subset.mjs on ${new Date().toISOString()}`,
    `-- Scope: 6 BI-curated tables, timestamps normalized to Asia/Manila (UTC+8)`,
    `USE \`${dbName}\`;`,
    'SET FOREIGN_KEY_CHECKS = 0;',
    'SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";',
    '',
  ];

  let total = 0;
  for (const table of TABLES) {
    const rawRows = tableData[table] || [];
    if (rawRows.length === 0) continue;

    const cols = TABLE_COLUMNS[table];
    const colList = cols.map((c) => `\`${c}\``).join(', ');
    const updateSql = cols.filter((c) => c !== 'id').map((c) => `\`${c}\` = VALUES(\`${c}\`)`).join(', ');

    chunks.push(`-- ${table} (${rawRows.length} rows)`);
    for (let i = 0; i < rawRows.length; i += batchSize) {
      const slice = rawRows.slice(i, i + batchSize).map((r) => transformRow(table, r));
      const valuesSql = slice.map((r) => `(${cols.map((c) => toSqlLiteral(c, r[c])).join(', ')})`).join(',\n  ');
      chunks.push(`INSERT INTO \`${table}\` (${colList}) VALUES\n  ${valuesSql}\nON DUPLICATE KEY UPDATE ${updateSql};`);
    }
    chunks.push('');
    total += rawRows.length;
  }

  chunks.push('SET FOREIGN_KEY_CHECKS = 1;', `-- Complete: ${total} rows exported.`);
  return { sql: chunks.join('\n'), total };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log('Usage: node scripts/export-supabase-subset.mjs [--out <file.sql>] [--from-csv <dir>] [--db dialectgo_bi] [--env <path>] [--batch 100]');
    process.exit(0);
  }
  const requireFn = getRequire();
  const tableData = opts.fromCsv ? readFromCsvDir(opts.fromCsv) : await fetchFromSupabase(requireFn, opts.envPath);
  const { sql, total } = buildSql({ tableData, dbName: opts.db, batchSize: opts.batch });
  fs.mkdirSync(path.dirname(opts.out), { recursive: true });
  fs.writeFileSync(opts.out, sql, 'utf8');
  console.log(`\nWrote ${total} rows to ${opts.out}`);
}

main().catch((err) => {
  console.error('Export failed:', err.message);
  process.exit(1);
});

