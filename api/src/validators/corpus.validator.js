import Joi from 'joi';
import {
  CORPUS_CONTEXTS,
  CORPUS_DIALECTS,
  CORPUS_STATUSES,
  PARTS_OF_SPEECH,
  SENTIMENT_SCORES,
} from '../constants/options.js';

const optionalNullableText = (max) =>
  Joi.string().trim().max(max).empty('').allow(null).default(null);

export const listCorpusQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  q: Joi.string().trim().max(200).allow('').default(''),
  language_id: Joi.number().integer().positive().empty('').optional(),
  dialect: Joi.string().trim().max(80).empty('').optional(),
  context_tag: Joi.string().trim().max(80).empty('').optional(),
  status: Joi.string().valid(...CORPUS_STATUSES).empty('').optional(),
  origin: Joi.string().valid('capstone_import', 'web_ui').empty('').optional(),
});

export const duplicateCorpusSchema = Joi.object({
  source_text: Joi.string().trim().min(1).max(255).required(),
  dialect: Joi.string().trim().min(1).max(80).required(),
  exclude_id: Joi.string().trim().max(36).empty('').optional(),
});

export const upsertCorpusSchema = Joi.object({
  source_text: Joi.string().trim().min(1).max(255).required(),
  standard_term: optionalNullableText(255),
  dialect_translation: optionalNullableText(1000),
  language_id: Joi.number().integer().positive().allow(null).optional(),
  dialect: Joi.string().trim().valid(...CORPUS_DIALECTS).required(),
  region: optionalNullableText(100),
  part_of_speech: Joi.string().trim().valid(...PARTS_OF_SPEECH).allow(null, '').default(null),
  context_tag: Joi.string().trim().valid(...CORPUS_CONTEXTS).allow(null, '').default('Other'),
  sentiment_score: Joi.number().valid(...SENTIMENT_SCORES).default(0),
  weight: Joi.number().min(0).max(5).default(1.0),
  status: Joi.string().valid(...CORPUS_STATUSES).default('validated'),
  allow_duplicate: Joi.boolean().default(false),
});

