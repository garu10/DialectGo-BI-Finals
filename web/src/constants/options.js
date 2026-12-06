export const PARTS_OF_SPEECH = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'pronoun',
  'preposition',
  'conjunction',
  'interjection',
  'phrase',
  'expression',
];

export const WIKI_CATEGORIES = [
  'Slang',
  'Idiom',
  'Expression',
  'Greeting',
  'Proverb',
  'Cultural',
  'Other',
];

export const WIKI_TYPES = ['Term', 'Phrase', 'Idiom', 'Question'];

export const WIKI_SENTIMENT_TAGS = ['Positive', 'Neutral', 'Negative', 'Humorous', 'Offensive'];

export const CORPUS_DIALECTS = [
  'General Tagalog',
  'Batangeño',
  'General Cebuano',
  'Boholano',
  'English',
];

export const CORPUS_CONTEXTS = [
  'Family',
  'Household',
  'Greetings',
  'Food',
  'Work',
  'School',
  'Gaming',
  'Internet Slang',
  'Social Media',
  'Flirty',
  'Happy',
  'Angry',
  'Sadness',
  'Profanity',
  'Regional',
  'Other',
];

export const SENTIMENT_CATEGORIES = [
  { score: 0, label: '0 · Neutral / Informational' },
  { score: 1, label: '1 · Flirty / Romantic' },
  { score: 2, label: '2 · Internet Slang / Gen-Z' },
  { score: 3, label: '3 · Happy / Positive' },
  { score: 4, label: '4 · Angry / Negative' },
  { score: 5, label: '5 · Regional Dialect' },
  { score: 9, label: '9 · Work / Hustle' },
  { score: 10, label: '10 · Gaming / Esports' },
  { score: 11, label: '11 · Social Media' },
  { score: 12, label: '12 · Family / Kinship' },
  { score: 13, label: '13 · Greetings / Pleasantries' },
  { score: 14, label: '14 · Sadness / Regret' },
  { score: 15, label: '15 · Profanity / Vulgar' },
];

export const CORPUS_WEIGHTS = [
  { value: 1.0, label: '1.0 · Normal' },
  { value: 1.2, label: '1.2 · Moderate' },
  { value: 1.5, label: '1.5 · High Priority' },
  { value: 2.0, label: '2.0 · Critical' },
];

export const CORPUS_STATUSES = ['validated', 'draft', 'archived'];

const FILIPINO_POS_MAP = {
  pangngalan: 'noun',
  pandiwa: 'verb',
  'pang-uri': 'adjective',
  'pang-abay': 'adverb',
  panghalip: 'pronoun',
  'pang-ukol': 'preposition',
  pangatnig: 'conjunction',
  padamdam: 'interjection',
};

export function normalizePos(rawPos) {
  if (!rawPos) return 'noun';
  const low = String(rawPos).trim().toLowerCase();
  const mapped = FILIPINO_POS_MAP[low] || low;
  return PARTS_OF_SPEECH.includes(mapped) ? mapped : 'noun';
}

export function getSentimentLabel(score) {
  const rounded = Math.round(Number(score) || 0);
  const found = SENTIMENT_CATEGORIES.find((c) => c.score === rounded);
  return found ? found.label : `${rounded} · Custom`;
}
