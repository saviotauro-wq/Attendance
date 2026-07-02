const request = require('supertest');
const { buildApp } = require('./helpers');

describe('security headers', () => {
  test('helmet sets common security headers', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/api/auth/me');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-dns-prefetch-control']).toBe('off');
  });

  test('session cookie is not marked Secure outside production', async () => {
    const { app } = buildApp();
    const res = await request(app).post('/api/auth/register').send({
      name: 'Cookie Test',
      email: 'cookie@example.com',
      password: 'password123',
    });
    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).not.toMatch(/Secure/);
  });
});
