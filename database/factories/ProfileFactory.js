import crypto from 'node:crypto';

export function makeProfile(overrides = {}) {
  const uid = overrides.id || crypto.randomUUID();
  return {
    id: uid,
    username: `user_${uid.slice(0, 6)}`,
    first_name: 'Juan',
    last_name: 'Dela Cruz',
    email: `user.${uid.slice(0, 6)}@dialectgo.local`,
    birth_date: '2004-05-14',
    province: 'Batangas',
    city: 'Tanauan',
    role: 'user',
    is_disabled: 0,
    streak_count: 1,
    last_active_at: null,
    password_hash: null,
    ...overrides,
  };
}

