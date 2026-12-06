import { pool } from '../config/db.js';

export const ProfileModel = {
  async findByEmail(email) {
    const [rows] = await pool.query(
      `SELECT id, username, first_name, last_name, email, role, is_disabled, password_hash
       FROM profiles
       WHERE LOWER(email) = LOWER(?)
       LIMIT 1`,
      [email]
    );
    return rows[0] || null;
  },

  async findById(id) {
    const [rows] = await pool.query(
      `SELECT id, username, first_name, last_name, email, role, is_disabled
       FROM profiles
       WHERE id = ?
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  },
};

