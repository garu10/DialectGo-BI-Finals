import { StatusCodes } from 'http-status-codes';
import { pool } from '../config/db.js';
import AppError from '../utils/AppError.js';
import { WikiModel } from '../models/wiki.model.js';
import { CorpusModel } from '../models/corpus.model.js';

function inferDialectFromSubmission(submission) {
  if (submission.language_code === 'ceb' || /cebu|bohol|visayas|mindanao/i.test(submission.region || '')) {
    return /bohol/i.test(submission.region || '') ? 'Boholano' : 'General Cebuano';
  }
  if (/batangas/i.test(submission.region || '')) return 'Batangeño';
  if (submission.language_code === 'en') return 'English';
  return 'General Tagalog';
}

export const WikiService = {
  async list(filters) {
    const [{ rows, total }, stats] = await Promise.all([
      WikiModel.list(filters),
      WikiModel.getStats(),
    ]);
    return { rows, total, stats };
  },

  async create(payload, adminId) {
    const id = await WikiModel.insert({ ...payload, user_id: adminId });
    return WikiModel.findById(id);
  },

  async update(id, payload) {
    const existing = await WikiModel.findById(id);
    if (!existing) {
      throw new AppError('Wiki submission not found.', StatusCodes.NOT_FOUND);
    }
    const resetToPending = existing.status !== 'pending';
    await WikiModel.update(id, payload, resetToPending);
    return WikiModel.findById(id);
  },

  async review(id, { decision, rejection_reason }, adminId) {
    const existing = await WikiModel.findById(id);
    if (!existing) {
      throw new AppError('Wiki submission not found.', StatusCodes.NOT_FOUND);
    }
    if (existing.status !== 'pending') {
      throw new AppError(
        `Only pending submissions can be reviewed (current status: ${existing.status}).`,
        StatusCodes.CONFLICT
      );
    }
    await WikiModel.review(id, { decision, rejection_reason, reviewed_by: adminId });
    return WikiModel.findById(id);
  },

  async promoteToCorpus(id, options, adminId) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const submission = await WikiModel.findById(id, conn);
      if (!submission) {
        throw new AppError('Wiki submission not found.', StatusCodes.NOT_FOUND);
      }
      if (submission.status !== 'verified') {
        throw new AppError('Only verified submissions can be promoted to the corpus.', StatusCodes.CONFLICT);
      }
      if (String(submission.type).toLowerCase() === 'question') {
        throw new AppError('Question-type submissions cannot be promoted to the corpus.', StatusCodes.UNPROCESSABLE_ENTITY);
      }
      const alreadyPromoted = await CorpusModel.findByPromotedSubmissionId(id, conn);
      if (alreadyPromoted) {
        throw new AppError('This submission has already been promoted to Dialect Corpus.', StatusCodes.CONFLICT);
      }

      const corpusId = await CorpusModel.insert(
        {
          language_id: submission.language_id,
          source_text: submission.source_term.trim().toLowerCase(),
          dialect_translation: submission.translation,
          standard_term: submission.translation,
          dialect: options?.dialect || inferDialectFromSubmission(submission),
          region: submission.region,
          part_of_speech: submission.type === 'Phrase' ? 'phrase' : 'expression',
          context_tag: options?.context_tag || submission.category || 'Regional',
          sentiment_score: 0,
          weight: 1.0,
          status: 'validated',
          promoted_from_submission_id: submission.id,
          created_by: adminId,
        },
        conn
      );

      await conn.commit();
      return CorpusModel.findById(corpusId);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async remove(id) {
    const affected = await WikiModel.remove(id);
    if (!affected) {
      throw new AppError('Wiki submission not found.', StatusCodes.NOT_FOUND);
    }
  },
};

