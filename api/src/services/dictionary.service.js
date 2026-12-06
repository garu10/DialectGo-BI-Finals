import { StatusCodes } from 'http-status-codes';
import { pool } from '../config/db.js';
import AppError from '../utils/AppError.js';
import { DictionaryModel } from '../models/dictionary.model.js';

async function assertValidPair(sourceEntry, targetEntryId, conn) {
  if (Number(sourceEntry.id) === Number(targetEntryId)) {
    throw new AppError('A word cannot be paired with itself.', StatusCodes.UNPROCESSABLE_ENTITY);
  }
  const target = await DictionaryModel.findById(targetEntryId, conn);
  if (!target) {
    throw new AppError('Target dictionary entry not found.', StatusCodes.NOT_FOUND);
  }
  if (Number(sourceEntry.language_id) === Number(target.language_id)) {
    throw new AppError(
      'Paired translation must belong to a different language.',
      StatusCodes.UNPROCESSABLE_ENTITY
    );
  }
  return target;
}

export const DictionaryService = {
  async listEntries(filters) {
    const [{ rows, total }, stats] = await Promise.all([
      DictionaryModel.listEntries(filters),
      DictionaryModel.getStats(),
    ]);
    return { rows, total, stats };
  },

  async listPairs(filters) {
    const [{ rows, total }, stats] = await Promise.all([
      DictionaryModel.listPairs(filters),
      DictionaryModel.getStats(),
    ]);
    return { rows, total, stats };
  },

  async checkDuplicates(term, languageId, excludeId = null) {
    return DictionaryModel.findDuplicates(term, languageId, excludeId);
  },

  async getEntryWithPairs(id) {
    const entry = await DictionaryModel.findById(id);
    if (!entry) {
      throw new AppError('Dictionary entry not found.', StatusCodes.NOT_FOUND);
    }
    const pairs = await DictionaryModel.findPairsForEntry(id);
    return { ...entry, pairs };
  },

  async createEntry(payload, adminId) {
    if (!payload.allow_duplicate) {
      const dups = await DictionaryModel.findDuplicates(payload.word_term, payload.language_id);
      if (dups.length > 0) {
        throw new AppError(
          `Duplicate word "${payload.word_term}" already exists in this language. Tick "Save anyway (homonym)" to proceed.`,
          StatusCodes.CONFLICT
        );
      }
    }

    if (payload.quick_pair && Number(payload.quick_pair.language_id) === Number(payload.language_id)) {
      throw new AppError(
        'Quick-paired translation must be in a different language.',
        StatusCodes.UNPROCESSABLE_ENTITY
      );
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const entryId = await DictionaryModel.insertEntry({ ...payload, created_by: adminId }, conn);
      const sourceEntry = await DictionaryModel.findById(entryId, conn);

      for (const link of payload.links || []) {
        await assertValidPair(sourceEntry, link.target_entry_id, conn);
        await DictionaryModel.upsertPair(
          {
            source_entry_id: entryId,
            target_entry_id: link.target_entry_id,
            context_note: link.context_note,
            created_by: adminId,
          },
          conn
        );
        if (link.bidirectional) {
          await DictionaryModel.upsertPair(
            {
              source_entry_id: link.target_entry_id,
              target_entry_id: entryId,
              context_note: link.context_note,
              created_by: adminId,
            },
            conn
          );
        }
      }

      if (payload.quick_pair) {
        const targetId = await DictionaryModel.insertEntry(
          { ...payload.quick_pair, created_by: adminId },
          conn
        );
        await DictionaryModel.upsertPair(
          {
            source_entry_id: entryId,
            target_entry_id: targetId,
            context_note: payload.quick_pair.context_note,
            created_by: adminId,
          },
          conn
        );
        if (payload.quick_pair.bidirectional) {
          await DictionaryModel.upsertPair(
            {
              source_entry_id: targetId,
              target_entry_id: entryId,
              context_note: payload.quick_pair.context_note,
              created_by: adminId,
            },
            conn
          );
        }
      }

      await conn.commit();
      return this.getEntryWithPairs(entryId);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async updateEntry(id, payload) {
    const existing = await DictionaryModel.findById(id);
    if (!existing) {
      throw new AppError('Dictionary entry not found.', StatusCodes.NOT_FOUND);
    }

    if (!payload.allow_duplicate) {
      const dups = await DictionaryModel.findDuplicates(payload.word_term, payload.language_id, id);
      if (dups.length > 0) {
        throw new AppError(
          `Another entry for "${payload.word_term}" already exists in this language.`,
          StatusCodes.CONFLICT
        );
      }
    }

    await DictionaryModel.updateEntry(id, payload);
    return this.getEntryWithPairs(id);
  },

  async deleteEntry(id) {
    const affected = await DictionaryModel.deleteEntry(id);
    if (!affected) {
      throw new AppError('Dictionary entry not found.', StatusCodes.NOT_FOUND);
    }
  },

  async addPair(sourceEntryId, payload, adminId) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const sourceEntry = await DictionaryModel.findById(sourceEntryId, conn);
      if (!sourceEntry) {
        throw new AppError('Source dictionary entry not found.', StatusCodes.NOT_FOUND);
      }
      await assertValidPair(sourceEntry, payload.target_entry_id, conn);

      await DictionaryModel.upsertPair(
        {
          source_entry_id: sourceEntryId,
          target_entry_id: payload.target_entry_id,
          context_note: payload.context_note,
          created_by: adminId,
        },
        conn
      );
      if (payload.bidirectional) {
        await DictionaryModel.upsertPair(
          {
            source_entry_id: payload.target_entry_id,
            target_entry_id: sourceEntryId,
            context_note: payload.context_note,
            created_by: adminId,
          },
          conn
        );
      }
      await conn.commit();
      return DictionaryModel.findPairsForEntry(sourceEntryId);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async removePair(sourceEntryId, linkId) {
    const affected = await DictionaryModel.deletePair(sourceEntryId, linkId);
    if (!affected) {
      throw new AppError('Translation pair not found.', StatusCodes.NOT_FOUND);
    }
  },
};

