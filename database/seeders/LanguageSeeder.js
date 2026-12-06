import { CORE_LANGUAGES } from '../factories/LanguageFactory.js';

export async function runLanguageSeeder(conn) {
  for (const lang of CORE_LANGUAGES) {
    await conn.execute(
      `INSERT IGNORE INTO languages (id, code, name, region_group, primary_region, is_active)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [lang.id, lang.code, lang.name, lang.region_group, lang.primary_region, lang.is_active]
    );
  }
  console.log(`[seed] LanguageSeeder: ensured ${CORE_LANGUAGES.length} core languages (en, tl, ceb).`);
}

