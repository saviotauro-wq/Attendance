const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { createUsersRepo } = require('./models/users');

async function ensureAdminSeeded(db, options = {}) {
  const isProduction = (options.nodeEnv || process.env.NODE_ENV) === 'production';
  const name = options.name || process.env.SEED_ADMIN_NAME || 'Admin';
  const email = options.email || process.env.SEED_ADMIN_EMAIL || 'admin@example.com';
  const password =
    options.password ||
    process.env.SEED_ADMIN_PASSWORD ||
    (isProduction ? crypto.randomBytes(12).toString('base64url') : 'admin123');

  const usersRepo = createUsersRepo(db);
  const existing = usersRepo.findByEmail(email);
  if (existing) {
    return { created: false, email };
  }

  const passwordHash = await bcrypt.hash(password, 10);
  usersRepo.create({ name, email, passwordHash, role: 'admin' });

  return { created: true, email, password };
}

module.exports = { ensureAdminSeeded };
