import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '../..');
export const DB_DIR = path.resolve(__dirname, '..');

function getApiRequire() {
  const apiPkg = path.join(REPO_ROOT, 'api', 'package.json');
  if (!fs.existsSync(apiPkg)) {
    throw new Error('api/package.json not found. Run npm run install:all first.');
  }
  return createRequire(apiPkg);
}

export function loadApiDependencies() {
  const req = getApiRequire();
  const dotenv = req('dotenv');
  const mysql = req('mysql2/promise');
  const bcrypt = req('bcryptjs');
  return { dotenv, mysql, bcrypt };
}

export function loadDbConfig({ forMigration = false } = {}) {
  const { dotenv } = loadApiDependencies();
  const envFile = path.join(REPO_ROOT, 'api', '.env');
  if (fs.existsSync(envFile)) {
    dotenv.config({ path: envFile });
  }

  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: (forMigration && process.env.MIGRATION_DB_USER) || process.env.DB_USER || 'dialectgo_app',
    password:
      forMigration && process.env.MIGRATION_DB_PASSWORD !== undefined
        ? process.env.MIGRATION_DB_PASSWORD
        : process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'dialectgo_bi',
  };
}

export async function openConnection({ withDatabase = true, multipleStatements = false, forMigration = false } = {}) {
  const { mysql } = loadApiDependencies();
  const cfg = loadDbConfig({ forMigration });

  const isLocalHost = cfg.host === '127.0.0.1' || cfg.host === 'localhost';
  const conn = await mysql.createConnection({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: withDatabase ? cfg.database : undefined,
    multipleStatements,
    dateStrings: true,
    timezone: '+08:00',
    charset: 'utf8mb4',
    allowPublicKeyRetrieval: isLocalHost,
  });

  return { conn, cfg };
}

