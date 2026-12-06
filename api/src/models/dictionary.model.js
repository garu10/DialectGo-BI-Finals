import { pool } from '../config/db.js';

function buildEntryWhere(filters) {
  const clauses = [];
  const params = [];

  if (filters.q) {
    clauses.push('(d.word_term LIKE ? OR d.definition LIKE ?)');
    params.push(`%${filters.q}%`, `%${filters.q}%`);
  }
  if (filters.language_id) {
    clauses.push('d.language_id = ?');
    params.push(filters.language_id);
  }
  if (filters.exclude_language_id) {
    clauses.push('d.language_id <> ?');
    params.push(filters.exclude_language_id);
  }
  if (filters.part_of_speech) {
    clauses.push('LOWER(d.part_of_speech) = LOWER(?)');
    params.push(filters.part_of_speech);
  }
  if (filters.origin) {
    clauses.push('d.origin = ?');
    params.push(filters.origin);
  }
  if (filters.link_status === 'linked') {
    clauses.push('EXISTS (SELECT 1 FROM dictionary_translations dt WHERE dt.source_entry_id = d.id)');
  } else if (filters.link_status === 'unlinked') {
    clauses.push('NOT EXISTS (SELECT 1 FROM dictionary_translations dt WHERE dt.source_entry_id = d.id)');
  }

  return {
    whereSql: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '',
    params,
  };
}

export const DictionaryModel = {
  async listEntries(filters) {
    const offset = (filters.page - 1) * filters.limit;
    const { whereSql, params } = buildEntryWhere(filters);

    const [rows] = await pool.query(
      `SELECT d.id, d.word_term, d.definition, d.part_of_speech, d.example_usage,
              d.language_id, d.origin, d.created_at, d.updated_at,
              l.name AS language_name, l.code AS language_code,
              (SELECT COUNT(*) FROM dictionary_translations dt WHERE dt.source_entry_id = d.id) AS linked_count
       FROM dictionary_entries d
       INNER JOIN languages l ON l.id = d.language_id
       ${whereSql}
       ORDER BY d.id DESC
       LIMIT ? OFFSET ?`,
      [...params, filters.limit, offset]
    );

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM dictionary_entries d ${whereSql}`,
      params
    );

    return { rows, total };
  },

  async getStats() {
    const [[entryAgg]] = await pool.query(
      `SELECT COUNT(*) AS total_entries,
              SUM(CASE WHEN origin = 'web_ui' THEN 1 ELSE 0 END) AS web_ui_entries,
              SUM(CASE WHEN NOT EXISTS (
                SELECT 1 FROM dictionary_translations dt WHERE dt.source_entry_id = d.id
              ) THEN 1 ELSE 0 END) AS unlinked_entries
       FROM dictionary_entries d`
    );
    const [[pairAgg]] = await pool.query(
      `SELECT COUNT(*) AS total_pairs,
              SUM(CASE WHEN origin = 'web_ui' THEN 1 ELSE 0 END) AS web_ui_pairs
       FROM dictionary_translations`
    );
    return {
      total_entries: Number(entryAgg.total_entries || 0),
      web_ui_entries: Number(entryAgg.web_ui_entries || 0),
      unlinked_entries: Number(entryAgg.unlinked_entries || 0),
      total_pairs: Number(pairAgg.total_pairs || 0),
      web_ui_pairs: Number(pairAgg.web_ui_pairs || 0),
    };
  },

  async findById(id, conn = pool) {
    const [rows] = await conn.query(
      `SELECT d.*, l.name AS language_name, l.code AS language_code
       FROM dictionary_entries d
       INNER JOIN languages l ON l.id = d.language_id
       WHERE d.id = ?
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  },

  async findPairsForEntry(entryId, conn = pool) {
    const [rows] = await conn.query(
      `SELECT dt.id AS link_id, dt.source_entry_id, dt.target_entry_id, dt.context_note, dt.origin, dt.created_at,
              t.word_term AS target_word_term, t.definition AS target_definition, t.part_of_speech AS target_pos,
              t.language_id AS target_language_id, l.name AS target_language_name, l.code AS target_language_code
       FROM dictionary_translations dt
       INNER JOIN dictionary_entries t ON t.id = dt.target_entry_id
       INNER JOIN languages l ON l.id = t.language_id
       WHERE dt.source_entry_id = ?
       ORDER BY dt.id DESC`,
      [entryId]
    );
    return rows;
  },

  async findDuplicates(term, languageId, excludeId = null, conn = pool) {
    const params = [term, languageId];
    let excludeSql = '';
    if (excludeId) {
      excludeSql = 'AND d.id <> ?';
      params.push(excludeId);
    }
    const [rows] = await conn.query(
      `SELECT d.id, d.word_term, d.definition, d.part_of_speech, l.name AS language_name
       FROM dictionary_entries d
       INNER JOIN languages l ON l.id = d.language_id
       WHERE LOWER(TRIM(d.word_term)) = LOWER(TRIM(?))
         AND d.language_id = ?
         ${excludeSql}
       LIMIT 10`,
      params
    );
    return rows;
  },

  async insertEntry(payload, conn = pool) {
    const [res] = await conn.query(
      `INSERT INTO dictionary_entries
         (word_term, definition, part_of_speech, example_usage, language_id, created_by, origin)
       VALUES (?, ?, ?, ?, ?, ?, 'web_ui')`,
      [
        payload.word_term,
        payload.definition,
        payload.part_of_speech,
        payload.example_usage,
        payload.language_id,
        payload.created_by,
      ]
    );
    return res.insertId;
  },

  async updateEntry(id, payload, conn = pool) {
    const [res] = await conn.query(
      `UPDATE dictionary_entries
       SET word_term = ?, definition = ?, part_of_speech = ?, example_usage = ?, language_id = ?
       WHERE id = ?`,
      [
        payload.word_term,
        payload.definition,
        payload.part_of_speech,
        payload.example_usage,
        payload.language_id,
        id,
      ]
    );
    return res.affectedRows;
  },

  async deleteEntry(id) {
    const [res] = await pool.query('DELETE FROM dictionary_entries WHERE id = ?', [id]);
    return res.affectedRows;
  },

  async listPairs(filters) {
    const offset = (filters.page - 1) * filters.limit;
    const clauses = [];
    const params = [];

    if (filters.q) {
      clauses.push('(s.word_term LIKE ? OR t.word_term LIKE ? OR dt.context_note LIKE ?)');
      params.push(`%${filters.q}%`, `%${filters.q}%`, `%${filters.q}%`);
    }
    if (filters.source_language_id) {
      clauses.push('s.language_id = ?');
      params.push(filters.source_language_id);
    }
    if (filters.target_language_id) {
      clauses.push('t.language_id = ?');
      params.push(filters.target_language_id);
    }
    if (filters.origin) {
      clauses.push('dt.origin = ?');
      params.push(filters.origin);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT dt.id, dt.source_entry_id, dt.target_entry_id, dt.context_note, dt.origin, dt.created_at,
              s.word_term AS source_word, s.part_of_speech AS source_pos,
              sl.id AS source_language_id, sl.name AS source_language_name, sl.code AS source_language_code,
              t.word_term AS target_word, t.part_of_speech AS target_pos,
              tl.id AS target_language_id, tl.name AS target_language_name, tl.code AS target_language_code
       FROM dictionary_translations dt
       INNER JOIN dictionary_entries s ON s.id = dt.source_entry_id
       INNER JOIN languages sl ON sl.id = s.language_id
       INNER JOIN dictionary_entries t ON t.id = dt.target_entry_id
       INNER JOIN languages tl ON tl.id = t.language_id
       ${whereSql}
       ORDER BY dt.id DESC
       LIMIT ? OFFSET ?`,
      [...params, filters.limit, offset]
    );

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM dictionary_translations dt
       INNER JOIN dictionary_entries s ON s.id = dt.source_entry_id
       INNER JOIN dictionary_entries t ON t.id = dt.target_entry_id
       ${whereSql}`,
      params
    );

    return { rows, total };
  },

  async upsertPair({ source_entry_id, target_entry_id, context_note, created_by }, conn = pool) {
    await conn.query(
      `INSERT INTO dictionary_translations
         (source_entry_id, target_entry_id, context_note, created_by, origin)
       VALUES (?, ?, ?, ?, 'web_ui')
       ON DUPLICATE KEY UPDATE context_note = COALESCE(VALUES(context_note), context_note)`,
      [source_entry_id, target_entry_id, context_note || null, created_by]
    );
  },

  async deletePair(sourceEntryId, linkId) {
    const [res] = await pool.query(
      'DELETE FROM dictionary_translations WHERE id = ? AND source_entry_id = ?',
      [linkId, sourceEntryId]
    );
    return res.affectedRows;
  },
};

