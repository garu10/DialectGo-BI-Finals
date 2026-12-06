import { StatusCodes } from 'http-status-codes';
import AppError from '../utils/AppError.js';
import { CorpusModel } from '../models/corpus.model.js';

export const CorpusService = {
  async list(filters) {
    const [{ rows, total }, stats] = await Promise.all([
      CorpusModel.list(filters),
      CorpusModel.getStats(),
    ]);
    return { rows, total, stats };
  },

  async checkDuplicates(sourceText, dialect, excludeId = null) {
    return CorpusModel.findDuplicates(sourceText, dialect, excludeId);
  },

  async create(payload, adminId) {
    if (!payload.allow_duplicate) {
      const dups = await CorpusModel.findDuplicates(payload.source_text, payload.dialect);
      if (dups.length > 0) {
        throw new AppError(
          `Rule for "${payload.source_text}" in ${payload.dialect} already exists. Tick "Save anyway" to allow a duplicate rule.`,
          StatusCodes.CONFLICT
        );
      }
    }
    const id = await CorpusModel.insert({ ...payload, created_by: adminId });
    return CorpusModel.findById(id);
  },

  async update(id, payload) {
    const existing = await CorpusModel.findById(id);
    if (!existing) {
      throw new AppError('Corpus entry not found.', StatusCodes.NOT_FOUND);
    }
    if (!payload.allow_duplicate) {
      const dups = await CorpusModel.findDuplicates(payload.source_text, payload.dialect, id);
      if (dups.length > 0) {
        throw new AppError(
          `Another rule for "${payload.source_text}" in ${payload.dialect} already exists.`,
          StatusCodes.CONFLICT
        );
      }
    }
    await CorpusModel.update(id, payload);
    return CorpusModel.findById(id);
  },

  async remove(id) {
    const affected = await CorpusModel.remove(id);
    if (!affected) {
      throw new AppError('Corpus entry not found.', StatusCodes.NOT_FOUND);
    }
  },
};

