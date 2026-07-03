const path = require('node:path');
const config = require('./config');
const { createDb } = require('./db');
const { createApp } = require('./app');
const { ensureAdminSeeded } = require('./seedAdmin');

const dbPath = config.DB_PATH || path.join(__dirname, '..', 'data', 'attendance.db');

const db = createDb(dbPath);
const app = createApp(db, { nodeEnv: config.NODE_ENV, sessionSecret: config.SESSION_SECRET });

ensureAdminSeeded(db, { nodeEnv: config.NODE_ENV })
  .then((result) => {
    if (result.created) {
      console.log(`Created admin account: ${result.email} / ${result.password}`);
      console.log('Change this password after first login.');
    }
  })
  .catch((err) => {
    console.error('Failed to seed admin account:', err);
  });

app.listen(config.PORT, () => {
  console.log(`Attendance app listening on http://localhost:${config.PORT}`);
});
