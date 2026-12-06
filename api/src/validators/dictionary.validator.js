import Joi from 'joi';
import { PARTS_OF_SPEECH } from '../constants/options.js';

const optionalNullableText = (max) =>
  Joi.string().trim().max(max).empty('').allow(null).default(null);

export const listEntriesQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  q: Joi.string().trim().max(200).allow('').default(''),
  language_id: Joi.number().integer().positive().empty('').optional(),
  part_of_speech: Joi.string().trim().max(60).empty('').optional(),
  origin: Joi.string().valid('capstone_import', 'web_ui').empty('').optional(),
  link_status: Joi.string().valid('linked', 'unlinked').empty('').optional(),
  exclude_language_id: Joi.number().integer().positive().empty('').optional(),
});

export const listPairsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  q: Joi.string().trim().max(200).allow('').default(''),
  source_language_id: Joi.number().integer().positive().empty('').optional(),
  target_language_id: Joi.number().integer().positive().empty('').optional(),
  origin: Joi.string().valid('capstone_import', 'web_ui').empty('').optional(),
});

export const duplicateCheckSchema = Joi.object({
  term: Joi.string().trim().min(1).max(200).required(),
  language_id: Joi.number().integer().positive().required(),
  exclude_id: Joi.number().integer().positive().empty('').optional(),
});

const pairLinkItemSchema = Joi.object({
  target_entry_id: Joi.number().integer().positive().required(),
  context_note: optionalNullableText(255),
  bidirectional: Joi.boolean().default(false),
});

const quickPairSchema = Joi.object({
  word_term: Joi.string().trim().min(1).max(200).required(),
  language_id: Joi.number().integer().positive().required(),
  part_of_speech: Joi.string().trim().valid(...PARTS_OF_SPEECH).required(),
  definition: optionalNullableText(2000),
  example_usage: optionalNullableText(1000),
  context_note: optionalNullableText(255),
  bidirectional: Joi.boolean().default(true),
});

export const createEntrySchema = Joi.object({
  word_term: Joi.string().trim().min(1).max(200).required(),
  language_id: Joi.number().integer().positive().required(),
  part_of_speech: Joi.string().trim().valid(...PARTS_OF_SPEECH).required(),
  definition: optionalNullableText(2000),
  example_usage: optionalNullableText(1000),
  allow_duplicate: Joi.boolean().default(false),
  links: Joi.array().items(pairLinkItemSchema).max(20).default([]),
  quick_pair: quickPairSchema.allow(null).optional(),
});

export const updateEntrySchema = Joi.object({
  word_term: Joi.string().trim().min(1).max(200).required(),
  language_id: Joi.number().integer().positive().required(),
  part_of_speech: Joi.string().trim().valid(...PARTS_OF_SPEECH).required(),
  definition: optionalNullableText(2000),
  example_usage: optionalNullableText(1000),
  allow_duplicate: Joi.boolean().default(false),
});

export const addPairSchema = pairLinkItemSchema;

