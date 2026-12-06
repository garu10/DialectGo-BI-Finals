import Joi from 'joi';
import {
  CORPUS_CONTEXTS,
  CORPUS_DIALECTS,
  WIKI_CATEGORIES,
  WIKI_TYPES,
} from '../constants/options.js';

const optionalNullableText = (max) =>
  Joi.string().trim().max(max).empty('').allow(null).default(null);

export const listWikiQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  q: Joi.string().trim().max(200).allow('').default(''),
  status: Joi.string().valid('pending', 'verified', 'rejected').empty('').optional(),
  language_id: Joi.number().integer().positive().empty('').optional(),
  category: Joi.string().trim().max(60).empty('').optional(),
});

export const upsertWikiSchema = Joi.object({
  source_term: Joi.string().trim().min(1).max(255).required(),
  translation: Joi.string().trim().min(1).max(2000).required(),
  language_id: Joi.number().integer().positive().allow(null).optional(),
  region: optionalNullableText(100),
  category: Joi.string().trim().valid(...WIKI_CATEGORIES).required(),
  type: Joi.string().trim().valid(...WIKI_TYPES).default('Term'),
  usage_example: optionalNullableText(1000),
  sentiment_tag: Joi.string()
    .trim()
    .valid('Positive', 'Neutral', 'Negative', 'Humorous', 'Offensive')
    .allow(null, '')
    .default('Neutral'),
});

export const reviewWikiSchema = Joi.object({
  decision: Joi.string().valid('verified', 'rejected').required(),
  rejection_reason: Joi.when('decision', {
    is: 'rejected',
    then: Joi.string().trim().min(5).max(255).required(),
    otherwise: Joi.string().trim().max(255).allow(null, '').default(null),
  }),
});

export const promoteWikiSchema = Joi.object({
  dialect: Joi.string().trim().valid(...CORPUS_DIALECTS).optional(),
  context_tag: Joi.string().trim().valid(...CORPUS_CONTEXTS).optional(),
});

