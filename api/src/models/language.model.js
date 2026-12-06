import { pool } from '../config/db.js';

export const LanguageModel = {
  async findAllActive() {
    const [rows] = await pool.query(
      `SELECT id, code, name, region_group, primary_region
       FROM languages
       WHERE is_active = 1
       ORDER BY id ASC`
    );
    return rows;
  },
};

