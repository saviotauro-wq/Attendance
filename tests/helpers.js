const { createDb } = require('../server/db');
const { createApp } = require('../server/app');

function buildApp() {
  const db = createDb(':memory:');
  const app = createApp(db, { sessionSecret: 'test-secret' });
  return { app, db };
}

module.exports = { buildApp };
