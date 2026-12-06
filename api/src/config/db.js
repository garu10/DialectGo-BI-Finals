import mysql from 'mysql2/promise';
import { env } from './env.js';

const isLocalHost = env.DB_HOST === '127.0.0.1' || env.DB_HOST === 'localhost';

export const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  connectionLimit: env.DB_CONNECTION_LIMIT,
  waitForConnections: true,
  dateStrings: true,
  timezone: '+08:00',
  charset: 'utf8mb4',
  allowPublicKeyRetrieval: isLocalHost,
});

export const pingDb = async () => {
  await pool.query('SELECT 1');
};

