import crypto from 'node:crypto';
import { pool } from '../config/db.js';

function buildCorpusWhere(filters) {
  const clauses = [];
  const params = [];

  if (filters.q) {
    clauses.push('(c.source_text LIKE ? OR c.standard_term LIKE ? OR c.dialect_translation LIKE ?)');
    params.push(`%${filters.q}%`, `%${filters.q}%`, `%${filters.q}%`);
  }
  if (filters.language_id) {
    clauses.push('c.language_id = ?');
    params.push(filters.language_id);
  }
  if (filters.dialect) {
    clauses.push('c.dialect = ?');
    params.push(filters.dialect);
  }
  if (filters.context_tag) {
    clauses.push('LOWER(c.context_tag) LIKE LOWER(?)');
    params.push(`%${filters.context_tag}%`);
  }
  if (filters.status) {
    clauses.push('c.status = ?');
    params.push(filters.status);
  }
  if (filters.origin) {
    clauses.push('c.origin = ?');
    params.push(filters.origin);
  }

  return {
    whereSql: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '',
    params,
  };
}

export const CorpusModel = {
  async list(filters) {
    const offset = (filters.page - 1) * filters.limit;
    const { whereSql, params } = buildCorpusWhere(filters);

    const [rows] = await pool.query(
      `SELECT c.id, c.language_id, c.source_text, c.dialect_translation, c.standard_term,
              c.dialect, c.region, c.part_of_speech, c.context_tag, c.sentiment_score,
              c.weight, c.status, c.promoted_from_submission_id, c.origin, c.created_at, c.updated_at,
              l.name AS language_name, l.code AS language_code
       FROM dialect_corpus c
       LEFT JOIN languages l ON l.id = c.language_id
       ${whereSql}
       ORDER BY c.created_at DESC, c.id DESC
       LIMIT ? OFFSET ?`,
      [...params, filters.limit, offset]
    );

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM dialect_corpus c ${whereSql}`,
      params
    );

    return { rows, total };
  },

  async getStats() {
    const [[agg]] = await pool.query(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN status = 'validated' THEN 1 ELSE 0 END) AS validated,
              SUM(CASE WHEN dialect IN ('General Cebuano','Boholano','Cebuano') THEN 1 ELSE 0 END) AS cebuano_family,
              SUM(CASE WHEN dialect IN ('General Tagalog','Batangeño','Tagalog') THEN 1 ELSE 0 END) AS tagalog_family,
              SUM(CASE WHEN origin = 'web_ui' THEN 1 ELSE 0 END) AS web_ui_count
       FROM dialect_corpus`
    );
    return {
      total: Number(agg.total || 0),
      validated: Number(agg.validated || 0),
      cebuano_family: Number(agg.cebuano_family || 0),
      tagalog_family: Number(agg.tagalog_family || 0),
      web_ui_count: Number(agg.web_ui_count || 0),
    };
  },

  async findById(id, conn = pool) {
    const [rows] = await conn.query(
      `SELECT c.*, l.name AS language_name
       FROM dialect_corpus c
       LEFT JOIN languages l ON l.id = c.language_id
       WHERE c.id = ?
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  },

  async findByPromotedSubmissionId(submissionId, conn = pool) {
    const [rows] = await conn.query(
      'SELECT id FROM dialect_corpus WHERE promoted_from_submission_id = ? LIMIT 1',
      [submissionId]
    );
    return rows[0] || null;
  },

  async findDuplicates(sourceText, dialect, excludeId = null) {
    const params = [sourceText, dialect];
    let excludeSql = '';
    if (excludeId) {
      excludeSql = 'AND id <> ?';
      params.push(excludeId);
    }
    const [rows] = await pool.query(
      `SELECT id, source_text, standard_term, dialect, context_tag, status
       FROM dialect_corpus
       WHERE LOWER(TRIM(source_text)) = LOWER(TRIM(?))
         AND dialect = ?
         ${excludeSql}
       LIMIT 10`,
      params
    );
    return rows;
  },

  async insert(payload, conn = pool) {
    const id = payload.id || crypto.randomUUID();
    await conn.query(
      `INSERT INTO dialect_corpus
         (id, language_id, source_text, dialect_translation, standard_term, dialect, region,
          part_of_speech, context_tag, sentiment_score, weight, status, promoted_from_submission_id, created_by, origin)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'web_ui')`,
      [
        id,
        payload.language_id ?? null,
        payload.source_text,
        payload.dialect_translation ?? null,
        payload.standard_term ?? null,
        payload.dialect,
        payload.region ?? null,
        payload.part_of_speech ?? null,
        payload.context_tag ?? null,
        payload.sentiment_score ?? 0,
        payload.weight ?? 1.0,
        payload.status ?? 'validated',
        payload.promoted_from_submission_id ?? null,
        payload.created_by ?? null,
      ]
    );
    return id;
  },

  async update(id, payload) {
    const [res] = await pool.query(
      `UPDATE dialect_corpus
       SET language_id = ?, source_text = ?, dialect_translation = ?, standard_term = ?,
           dialect = ?, region = ?, part_of_speech = ?, context_tag = ?,
           sentiment_score = ?, weight = ?, status = ?
       WHERE id = ?`,
      [
        payload.language_id ?? null,
        payload.source_text,
        payload.dialect_translation ?? null,
        payload.standard_term ?? null,
        payload.dialect,
        payload.region ?? null,
        payload.part_of_speech ?? null,
        payload.context_tag ?? null,
        payload.sentiment_score ?? 0,
        payload.weight ?? 1.0,
        payload.status ?? 'validated',
        id,
      ]
    );
    return res.affectedRows;
  },

  async remove(id) {
    const [res] = await pool.query('DELETE FROM dialect_corpus WHERE id = ?', [id]);
    return res.affectedRows;
  },
};

