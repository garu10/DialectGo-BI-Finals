export function makeLanguage(overrides = {}) {
  return {
    code: 'hil',
    name: 'Hiligaynon',
    region_group: 'Visayas',
    primary_region: 'Western Visayas',
    is_active: 1,
    ...overrides,
  };
}

export const CORE_LANGUAGES = [
  { id: 1, code: 'en', name: 'English', region_group: 'International', primary_region: 'International', is_active: 1 },
  { id: 2, code: 'tl', name: 'Tagalog', region_group: 'Luzon', primary_region: 'Metro Manila / CALABARZON', is_active: 1 },
  { id: 3, code: 'ceb', name: 'Cebuano', region_group: 'Visayas', primary_region: 'Central Visayas', is_active: 1 },
];

