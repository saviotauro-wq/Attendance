const path = require('node:path');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const { createUsersRepo } = require('./models/users');
const { createAttendanceRepo } = require('./models/attendance');
const { createAuthRouter } = require('./routes/auth');
const { createAttendanceRouter } = require('./routes/attendance');
const { createAdminRouter } = require('./routes/admin');

function createApp(db, options = {}) {
  const nodeEnv = options.nodeEnv || process.env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';
  const isTest = nodeEnv === 'test';

  const usersRepo = createUsersRepo(db);
  const attendanceRepo = createAttendanceRepo(db);

  const app = express();

  if (isProduction) {
    // Required so express-session sees requests as secure when behind a
    // reverse proxy (e.g. nginx, a load balancer) terminating TLS.
    app.set('trust proxy', 1);
  }

  app.use(helmet());
  app.use(express.json());
  app.use(
    session({
      secret: options.sessionSecret || process.env.SESSION_SECRET || 'dev-secret-change-me',
      resave: false,
      saveUninitialized: false,
      cookie: { httpOnly: true, sameSite: 'lax', secure: isProduction },
    })
  );

  if (!isTest) {
    const authLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 20,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many attempts, please try again later' },
    });
    app.use('/api/auth/login', authLimiter);
    app.use('/api/auth/register', authLimiter);
  }

  app.use('/api/auth', createAuthRouter({ usersRepo }));
  app.use('/api/attendance', createAttendanceRouter({ attendanceRepo }));
  app.use('/api/admin', createAdminRouter({ attendanceRepo, usersRepo }));

  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = { createApp };
