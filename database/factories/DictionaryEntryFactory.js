export function makeDictionaryEntry(overrides = {}) {
  return {
    word_term: 'Padayon',
    definition: 'To move forward or continue despite difficulties.',
    part_of_speech: 'verb',
    example_usage: 'Padayon lang sa pag-eskwela bisan lisod.',
    language_id: 3,
    created_by: null,
    origin: 'web_ui',
    ...overrides,
  };
}

export function makeDictionaryPair(sourceEntryId, targetEntryId, overrides = {}) {
  return {
    source_entry_id: sourceEntryId,
    target_entry_id: targetEntryId,
    context_note: 'Standard cross-language equivalent',
    created_by: null,
    origin: 'web_ui',
    ...overrides,
  };
}

