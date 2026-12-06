import crypto from 'node:crypto';

export function makeDialectCorpus(overrides = {}) {
  return {
    id: overrides.id || crypto.randomUUID(),
    language_id: 3,
    source_text: 'maayong buntag',
    dialect_translation: 'Good morning',
    standard_term: 'magandang umaga',
    dialect: 'General Cebuano',
    region: 'Cebu',
    part_of_speech: 'expression',
    context_tag: 'Greetings',
    sentiment_score: 13.0,
    weight: 1.5,
    status: 'validated',
    promoted_from_submission_id: null,
    created_by: null,
    origin: 'web_ui',
    ...overrides,
  };
}

