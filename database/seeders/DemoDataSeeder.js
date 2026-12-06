import { makeProfile } from '../factories/ProfileFactory.js';
import { makeDictionaryEntry, makeDictionaryPair } from '../factories/DictionaryEntryFactory.js';
import { makeDialectCorpus } from '../factories/DialectCorpusFactory.js';
import { makeDialectSubmission } from '../factories/DialectSubmissionFactory.js';

/**
 * Optional offline development seeder (`npm run db:seed:demo`).
 * Use real exported Supabase data (04_capstone_seed.sql) for the final BI evaluation.
 */
export async function runDemoDataSeeder(conn, adminId) {
  const learner = makeProfile({
    id: '00000000-0000-0000-0000-000000000002',
    username: 'maria_s',
    first_name: 'Maria',
    last_name: 'Santos',
    email: 'maria.santos@dialectgo.local',
    province: 'Batangas',
    city: 'Tanauan',
    streak_count: 5,
  });

  await conn.execute(
    `INSERT IGNORE INTO profiles
       (id, username, first_name, last_name, email, birth_date, province, city, role, is_disabled, streak_count)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      learner.id, learner.username, learner.first_name, learner.last_name,
      learner.email, learner.birth_date, learner.province, learner.city,
      learner.role, learner.is_disabled, learner.streak_count,
    ]
  );

  const cebEntry = makeDictionaryEntry({ created_by: adminId });
  const tlEntry = makeDictionaryEntry({
    word_term: 'Magpatuloy',
    definition: 'To keep going or persevere.',
    part_of_speech: 'verb',
    example_usage: 'Magpatuloy ka lang sa iyong mga pangarap.',
    language_id: 2,
    created_by: adminId,
  });

  const [cebRes] = await conn.execute(
    `INSERT INTO dictionary_entries (word_term, definition, part_of_speech, example_usage, language_id, created_by, origin)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [cebEntry.word_term, cebEntry.definition, cebEntry.part_of_speech, cebEntry.example_usage, cebEntry.language_id, cebEntry.created_by, cebEntry.origin]
  );
  const [tlRes] = await conn.execute(
    `INSERT INTO dictionary_entries (word_term, definition, part_of_speech, example_usage, language_id, created_by, origin)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [tlEntry.word_term, tlEntry.definition, tlEntry.part_of_speech, tlEntry.example_usage, tlEntry.language_id, tlEntry.created_by, tlEntry.origin]
  );

  const pair = makeDictionaryPair(cebRes.insertId, tlRes.insertId, { created_by: adminId });
  await conn.execute(
    `INSERT IGNORE INTO dictionary_translations (source_entry_id, target_entry_id, context_note, created_by, origin)
     VALUES (?, ?, ?, ?, ?)`,
    [pair.source_entry_id, pair.target_entry_id, pair.context_note, pair.created_by, pair.origin]
  );

  const corpus = makeDialectCorpus({ created_by: adminId });
  await conn.execute(
    `INSERT IGNORE INTO dialect_corpus
       (id, language_id, source_text, dialect_translation, standard_term, dialect, region, part_of_speech, context_tag, sentiment_score, weight, status, created_by, origin)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      corpus.id, corpus.language_id, corpus.source_text, corpus.dialect_translation,
      corpus.standard_term, corpus.dialect, corpus.region, corpus.part_of_speech,
      corpus.context_tag, corpus.sentiment_score, corpus.weight, corpus.status,
      corpus.created_by, corpus.origin,
    ]
  );

  const wiki = makeDialectSubmission({ user_id: learner.id });
  await conn.execute(
    `INSERT IGNORE INTO dialect_submissions
       (id, user_id, language_id, source_term, translation, region, category, type, usage_example, sentiment_tag, status, upvotes, views, origin)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      wiki.id, wiki.user_id, wiki.language_id, wiki.source_term, wiki.translation,
      wiki.region, wiki.category, wiki.type, wiki.usage_example, wiki.sentiment_tag,
      wiki.status, wiki.upvotes, wiki.views, wiki.origin,
    ]
  );

  console.log('[seed] DemoDataSeeder: inserted sample dev records across the 6 scoped tables.');
}
