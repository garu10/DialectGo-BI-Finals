#!/usr/bin/env node
/**
 * DialectGo BI MySQL Migration Runner
 *
 * Usage:
 *   node database/migrate.mjs            # run pending migrations
 *   node database/migrate.mjs --status   # list applied vs pending migrations
 *   node database/migrate.mjs --fresh    # drop all DialectGo BI tables and re-migrate
 */

import fs from 'node:fs';
import path from 'node:path';
import { DB_DIR, openConnection } from './lib/dbClient.js';

const MIGRATIONS_DIR = path.join(DB_DIR, 'migrations');

const DROP_ORDER = [
  'user_recommended_translations',
  'user_feedback',
  'translation_history',
  'dialect_corpus',
  'dialect_submissions',
  'dictionary_translations',
  'dictionary_entries',
  'profiles',
  'languages',
  'schema_migrations',
];

async function ensureSchemaMigrations(conn) {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      migration  VARCHAR(255) PRIMARY KEY,
      applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
  `);
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const isFresh = args.has('--fresh');
  const isStatus = args.has('--status');

  const { conn, cfg } = await openConnection({ withDatabase: false, multipleStatements: true, forMigration: true });

  try {
    try {
      await conn.query(
        `CREATE DATABASE IF NOT EXISTS \`${cfg.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;`
      );
    } catch {
      // Ignore if DB already exists and user only has database-scoped privileges
    }
    await conn.query(`USE \`${cfg.database}\`;`);

    if (isFresh) {
      console.log(`[migrate] Dropping tables in ${cfg.database}...`);
      await conn.query('SET FOREIGN_KEY_CHECKS = 0;');
      for (const table of DROP_ORDER) {
        await conn.query(`DROP TABLE IF EXISTS \`${table}\`;`);
      }
      await conn.query('SET FOREIGN_KEY_CHECKS = 1;');
    }

    await ensureSchemaMigrations(conn);

    const [appliedRows] = await conn.query('SELECT migration, applied_at FROM schema_migrations ORDER BY migration ASC');
    const appliedSet = new Set(appliedRows.map((r) => r.migration));

    const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();

    if (isStatus) {
      for (const file of files) {
        const state = appliedSet.has(file) ? 'APPLIED' : 'PENDING';
        console.log(`  [${state}] ${file}`);
      }
      return;
    }

    let ran = 0;
    for (const file of files) {
      if (appliedSet.has(file)) continue;
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      await conn.query(sql);
      await conn.execute('INSERT INTO schema_migrations (migration) VALUES (?)', [file]);
      console.log(`[migrate] Applied: ${file}`);
      ran++;
    }

    if (ran === 0) {
      console.log('[migrate] Nothing to migrate (all migrations already applied).');
    } else {
      console.log(`[migrate] Done (${ran} migration(s) applied).`);
    }
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('[migrate] Error:', err.message);
  process.exit(1);
});

