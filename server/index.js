const path = require('node:path');
const config = require('./config');
const { createDb } = require('./db');
const { createApp } = require('./app');

const dbPath = config.DB_PATH || path.join(__dirname, '..', 'data', 'attendance.db');

const db = createDb(dbPath);
const app = createApp(db, { nodeEnv: config.NODE_ENV, sessionSecret: config.SESSION_SECRET });

app.listen(config.PORT, () => {
  console.log(`Attendance app listening on http://localhost:${config.PORT}`);
});
