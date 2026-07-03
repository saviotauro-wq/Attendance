const { createDb } = require('../server/db');
const { ensureAdminSeeded } = require('../server/seedAdmin');
const { createUsersRepo } = require('../server/models/users');

describe('ensureAdminSeeded', () => {
  test('creates an admin account when none exists', async () => {
    const db = createDb(':memory:');
    const result = await ensureAdminSeeded(db, {
      email: 'admin@example.com',
      password: 'adminpass',
      nodeEnv: 'development',
    });

    expect(result.created).toBe(true);
    expect(result.email).toBe('admin@example.com');

    const usersRepo = createUsersRepo(db);
    const user = usersRepo.findByEmail('admin@example.com');
    expect(user.role).toBe('admin');
  });

  test('does not duplicate an existing admin account', async () => {
    const db = createDb(':memory:');
    await ensureAdminSeeded(db, { email: 'admin@example.com', password: 'adminpass' });
    const second = await ensureAdminSeeded(db, { email: 'admin@example.com', password: 'other' });

    expect(second.created).toBe(false);

    const usersRepo = createUsersRepo(db);
    const users = usersRepo.listAll();
    expect(users.filter((u) => u.email === 'admin@example.com')).toHaveLength(1);
  });

  test('generates a random password in production when none is provided', async () => {
    const db = createDb(':memory:');
    const result = await ensureAdminSeeded(db, {
      email: 'admin2@example.com',
      nodeEnv: 'production',
    });

    expect(result.created).toBe(true);
    expect(result.password).toBeTruthy();
    expect(result.password.length).toBeGreaterThan(10);
  });
});
