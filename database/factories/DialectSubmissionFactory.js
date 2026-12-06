import crypto from 'node:crypto';

export function makeDialectSubmission(overrides = {}) {
  return {
    id: overrides.id || crypto.randomUUID(),
    user_id: null,
    language_id: 3,
    source_term: 'Puhon',
    translation: 'God willing / Hopefully in time',
    region: 'Cebu',
    category: 'Expression',
    type: 'Term',
    usage_example: 'Magkita ra ta puhon.',
    sentiment_tag: 'Positive',
    status: 'pending',
    upvotes: 4,
    views: 19,
    rejection_reason: null,
    reviewed_by: null,
    reviewed_at: null,
    origin: 'web_ui',
    ...overrides,
  };
}

