describe('config', () => {
  const ORIGINAL_ENV = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...ORIGINAL_ENV };
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  test('throws in production when SESSION_SECRET is missing', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.SESSION_SECRET;
    expect(() => require('../server/config')).toThrow(/SESSION_SECRET/);
  });

  test('falls back to a dev secret outside production', () => {
    process.env.NODE_ENV = 'development';
    delete process.env.SESSION_SECRET;
    const config = require('../server/config');
    expect(config.SESSION_SECRET).toBe('dev-secret-change-me');
  });

  test('uses SESSION_SECRET from env when provided', () => {
    process.env.NODE_ENV = 'production';
    process.env.SESSION_SECRET = 'super-secret-value';
    const config = require('../server/config');
    expect(config.SESSION_SECRET).toBe('super-secret-value');
  });
});
