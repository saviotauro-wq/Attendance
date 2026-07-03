const path = require('node:path');
require('dotenv').config();
const { createDb } = require('../server/db');
const { ensureAdminSeeded } = require('../server/seedAdmin');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'attendance.db');

async function main() {
  const db = createDb(DB_PATH);
  const result = await ensureAdminSeeded(db);

  if (!result.created) {
    console.log(`Admin account already exists: ${result.email}`);
    return;
  }

  console.log(`Created admin account: ${result.email} / ${result.password}`);
  console.log('Change this password after first login.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
