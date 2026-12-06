import crypto from 'node:crypto';
import { pool } from '../config/db.js';

function buildWikiWhere(filters) {
  const clauses = [];
  const params = [];

  if (filters.q) {
    clauses.push('(s.source_term LIKE ? OR s.translation LIKE ? OR s.region LIKE ?)');
    params.push(`%${filters.q}%`, `%${filters.q}%`, `%${filters.q}%`);
  }
  if (filters.status) {
    clauses.push('s.status = ?');
    params.push(filters.status);
  }
  if (filters.language_id) {
    clauses.push('s.language_id = ?');
    params.push(filters.language_id);
  }
  if (filters.category) {
    clauses.push('LOWER(s.category) = LOWER(?)');
    params.push(filters.category);
  }

  return {
    whereSql: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '',
    params,
  };
}

export const WikiModel = {
  async list(filters) {
    const offset = (filters.page - 1) * filters.limit;
    const { whereSql, params } = buildWikiWhere(filters);

    const [rows] = await pool.query(
      `SELECT s.id, s.user_id, s.language_id, s.source_term, s.translation, s.region,
              s.category, s.type, s.usage_example, s.sentiment_tag, s.status,
              s.upvotes, s.views, s.rejection_reason, s.reviewed_by, s.reviewed_at,
              s.origin, s.created_at, s.updated_at,
              TIMESTAMPDIFF(DAY, s.created_at, NOW()) AS age_days,
              l.name AS language_name, l.code AS language_code,
              TRIM(CONCAT(COALESCE(p.first_name, ''), ' ', COALESCE(p.last_name, ''))) AS contributor_name,
              p.username AS contributor_username,
              TRIM(CONCAT(COALESCE(rv.first_name, ''), ' ', COALESCE(rv.last_name, ''))) AS reviewer_name,
              (SELECT dc.id FROM dialect_corpus dc WHERE dc.promoted_from_submission_id = s.id LIMIT 1) AS promoted_corpus_id
       FROM dialect_submissions s
       LEFT JOIN languages l ON l.id = s.language_id
       LEFT JOIN profiles p ON p.id = s.user_id
       LEFT JOIN profiles rv ON rv.id = s.reviewed_by
       ${whereSql}
       ORDER BY FIELD(s.status, 'pending', 'verified', 'rejected'), s.upvotes DESC, s.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, filters.limit, offset]
    );

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM dialect_submissions s ${whereSql}`,
      params
    );

    return { rows, total };
  },

  async getStats() {
    const [[agg]] = await pool.query(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
              SUM(CASE WHEN status = 'verified' THEN 1 ELSE 0 END) AS verified,
              SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected
       FROM dialect_submissions`
    );
    return {
      total: Number(agg.total || 0),
      pending: Number(agg.pending || 0),
      verified: Number(agg.verified || 0),
      rejected: Number(agg.rejected || 0),
    };
  },

  async findById(id, conn = pool) {
    const [rows] = await conn.query(
      `SELECT s.*, l.name AS language_name, l.code AS language_code,
              (SELECT dc.id FROM dialect_corpus dc WHERE dc.promoted_from_submission_id = s.id LIMIT 1) AS promoted_corpus_id
       FROM dialect_submissions s
       LEFT JOIN languages l ON l.id = s.language_id
       WHERE s.id = ?
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  },

  async insert(payload) {
    const id = crypto.randomUUID();
    await pool.query(
      `INSERT INTO dialect_submissions
         (id, user_id, language_id, source_term, translation, region, category, type,
          usage_example, sentiment_tag, status, origin)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'web_ui')`,
      [
        id,
        payload.user_id,
        payload.language_id ?? null,
        payload.source_term,
        payload.translation,
        payload.region ?? null,
        payload.category,
        payload.type ?? 'Term',
        payload.usage_example ?? null,
        payload.sentiment_tag ?? 'Neutral',
      ]
    );
    return id;
  },

  async update(id, payload, resetToPending = false) {
    const resetSql = resetToPending
      ? ", status = 'pending', reviewed_by = NULL, reviewed_at = NULL, rejection_reason = NULL"
      : '';
    const [res] = await pool.query(
      `UPDATE dialect_submissions
       SET language_id = ?, source_term = ?, translation = ?, region = ?,
           category = ?, type = ?, usage_example = ?, sentiment_tag = ?
           ${resetSql}
       WHERE id = ?`,
      [
        payload.language_id ?? null,
        payload.source_term,
        payload.translation,
        payload.region ?? null,
        payload.category,
        payload.type ?? 'Term',
        payload.usage_example ?? null,
        payload.sentiment_tag ?? 'Neutral',
        id,
      ]
    );
    return res.affectedRows;
  },

  async review(id, { decision, rejection_reason, reviewed_by }) {
    const [res] = await pool.query(
      `UPDATE dialect_submissions
       SET status = ?, rejection_reason = ?, reviewed_by = ?, reviewed_at = NOW()
       WHERE id = ?`,
      [decision, decision === 'rejected' ? rejection_reason : null, reviewed_by, id]
    );
    return res.affectedRows;
  },

  async remove(id) {
    const [res] = await pool.query('DELETE FROM dialect_submissions WHERE id = ?', [id]);
    return res.affectedRows;
  },
};

