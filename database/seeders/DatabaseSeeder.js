import fs from 'node:fs';
import path from 'node:path';
import { DB_DIR } from '../lib/dbClient.js';
import { runLanguageSeeder } from './LanguageSeeder.js';
import { runAdminUserSeeder } from './AdminUserSeeder.js';
import { runDemoDataSeeder } from './DemoDataSeeder.js';

export async function runDatabaseSeeder(conn, { demo = false, sqlFile = null } = {}) {
  const defaultCapstoneSql = path.join(DB_DIR, '04_capstone_seed.sql');
  const targetSql = sqlFile ? path.resolve(process.cwd(), sqlFile) : (fs.existsSync(defaultCapstoneSql) ? defaultCapstoneSql : null);

  await runLanguageSeeder(conn);

  if (targetSql) {
    console.log(`[seed] Importing Capstone SQL dump: ${path.relative(DB_DIR, targetSql)} ...`);
    const sql = fs.readFileSync(targetSql, 'utf8');
    await conn.query(sql);
    console.log('[seed] Capstone SQL import complete.');
  } else {
    console.log('[seed] No 04_capstone_seed.sql found; skipping Capstone import.');
  }

  const adminId = await runAdminUserSeeder(conn);

  if (demo) {
    await runDemoDataSeeder(conn, adminId);
  }
}

