#!/usr/bin/env node
/**
 * DialectGo BI Database Seeder Runner
 *
 * Usage:
 *   node database/seed.mjs                      # core languages + admin (+ 04_capstone_seed.sql if present)
 *   node database/seed.mjs --from-sql <file>    # also import a specific exported Capstone .sql file
 *   node database/seed.mjs --demo               # also insert factory sample dev rows across all 9 tables
 */

import { openConnection } from './lib/dbClient.js';
import { runDatabaseSeeder } from './seeders/DatabaseSeeder.js';

function parseArgs(argv) {
  const opts = { demo: false, sqlFile: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--demo') opts.demo = true;
    else if (argv[i] === '--from-sql' && argv[i + 1]) opts.sqlFile = argv[++i];
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const { conn } = await openConnection({ withDatabase: true, multipleStatements: true });

  try {
    await runDatabaseSeeder(conn, opts);
    console.log('[seed] Seeding completed successfully.');
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('[seed] Error:', err.message);
  process.exit(1);
});

