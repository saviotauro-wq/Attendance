const path = require('node:path');
const crypto = require('node:crypto');
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { createDb } = require('../server/db');
const { createUsersRepo } = require('../server/models/users');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'attendance.db');
const isProduction = process.env.NODE_ENV === 'production';

const ADMIN_NAME = process.env.SEED_ADMIN_NAME || 'Admin';
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@example.com';
const ADMIN_PASSWORD =
  process.env.SEED_ADMIN_PASSWORD || (isProduction ? crypto.randomBytes(12).toString('base64url') : 'admin123');

async function main() {
  const db = createDb(DB_PATH);
  const usersRepo = createUsersRepo(db);

  const existing = usersRepo.findByEmail(ADMIN_EMAIL);
  if (existing) {
    console.log(`Admin account already exists: ${ADMIN_EMAIL}`);
    return;
  }

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
  usersRepo.create({ name: ADMIN_NAME, email: ADMIN_EMAIL, passwordHash, role: 'admin' });

  console.log(`Created admin account: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  console.log('Change this password after first login.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
