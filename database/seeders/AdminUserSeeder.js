import { loadApiDependencies } from '../lib/dbClient.js';

const DEFAULT_ADMIN_ID = '00000000-0000-0000-0000-000000000001';

export async function runAdminUserSeeder(conn) {
  const { bcrypt } = loadApiDependencies();
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@dialectgo.com';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@123';
  const hash = bcrypt.hashSync(adminPassword, 10);

  const [existing] = await conn.execute(
    'SELECT id, password_hash FROM profiles WHERE email = ? LIMIT 1',
    [adminEmail]
  );

  if (existing.length > 0) {
    if (!existing[0].password_hash) {
      await conn.execute(
        "UPDATE profiles SET password_hash = ?, role = 'admin', is_disabled = 0 WHERE id = ?",
        [hash, existing[0].id]
      );
      console.log(`[seed] AdminUserSeeder: set local password on existing admin ${adminEmail}.`);
    } else {
      console.log(`[seed] AdminUserSeeder: admin ${adminEmail} already has a password_hash.`);
    }
  } else {
    await conn.execute(
      `INSERT INTO profiles (id, username, first_name, last_name, email, role, is_disabled, password_hash)
       VALUES (?, 'admin', 'DialectGo', 'Administrator', ?, 'admin', 0, ?)`,
      [DEFAULT_ADMIN_ID, adminEmail, hash]
    );
    console.log(`[seed] AdminUserSeeder: created local admin ${adminEmail} (password: ${adminPassword}).`);
  }

  // Ensure any imported Capstone admin accounts can also log in offline during local BI dev
  const [updatedAdmins] = await conn.execute(
    "UPDATE profiles SET password_hash = ? WHERE role = 'admin' AND (password_hash IS NULL OR password_hash = '')",
    [hash]
  );
  if (updatedAdmins.affectedRows > 0) {
    console.log(
      `[seed] AdminUserSeeder: enabled local login (password: ${adminPassword}) on ${updatedAdmins.affectedRows} imported admin account(s).`
    );
  }

  return existing[0]?.id || DEFAULT_ADMIN_ID;
}

