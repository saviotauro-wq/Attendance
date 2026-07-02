const request = require('supertest');
const { buildApp } = require('./helpers');

describe('auth', () => {
  let app;

  beforeEach(() => {
    ({ app } = buildApp());
  });

  test('registers a new employee and starts a session', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.role).toBe('employee');
    expect(res.body.email).toBe('ada@example.com');
    expect(res.body).not.toHaveProperty('password_hash');
  });

  test('rejects registration with missing fields', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'No Email' });
    expect(res.status).toBe(400);
  });

  test('rejects duplicate email registration', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Ada',
      email: 'dup@example.com',
      password: 'password123',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Ada Two',
      email: 'dup@example.com',
      password: 'password123',
    });

    expect(res.status).toBe(409);
  });

  test('logs in with correct credentials and rejects wrong password', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Grace Hopper',
      email: 'grace@example.com',
      password: 'password123',
    });

    const agent = request.agent(app);

    const badLogin = await agent
      .post('/api/auth/login')
      .send({ email: 'grace@example.com', password: 'wrong' });
    expect(badLogin.status).toBe(401);

    const goodLogin = await agent
      .post('/api/auth/login')
      .send({ email: 'grace@example.com', password: 'password123' });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.email).toBe('grace@example.com');
  });

  test('GET /me requires authentication', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('session persists across requests and logout clears it', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      name: 'Margaret Hamilton',
      email: 'margaret@example.com',
      password: 'password123',
    });

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.name).toBe('Margaret Hamilton');

    await agent.post('/api/auth/logout');

    const meAfterLogout = await agent.get('/api/auth/me');
    expect(meAfterLogout.status).toBe(401);
  });
});
