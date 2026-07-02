require('dotenv').config();

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';

const DEV_SESSION_SECRET = 'dev-secret-change-me';

function resolveSessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (secret) return secret;
  if (isProduction) {
    throw new Error(
      'SESSION_SECRET must be set in production. Set it via an environment variable or .env file.'
    );
  }
  return DEV_SESSION_SECRET;
}

module.exports = {
  NODE_ENV,
  isProduction,
  PORT: Number(process.env.PORT) || 3000,
  DB_PATH: process.env.DB_PATH,
  SESSION_SECRET: resolveSessionSecret(),
};
