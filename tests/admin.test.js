const request = require('supertest');
const bcrypt = require('bcryptjs');
const { buildApp } = require('./helpers');
const { createUsersRepo } = require('../server/models/users');

async function createAdmin(db) {
  const usersRepo = createUsersRepo(db);
  const passwordHash = await bcrypt.hash('adminpass', 10);
  return usersRepo.create({
    name: 'Admin User',
    email: 'admin@example.com',
    passwordHash,
    role: 'admin',
  });
}

describe('admin', () => {
  let app;
  let db;

  beforeEach(async () => {
    ({ app, db } = buildApp());
  });

  test('non-admin employees cannot access admin routes', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      name: 'Regular Employee',
      email: 'employee@example.com',
      password: 'password123',
    });

    const res = await agent.get('/api/admin/attendance');
    expect(res.status).toBe(403);
  });

  test('unauthenticated requests are rejected', async () => {
    const res = await request(app).get('/api/admin/users');
    expect(res.status).toBe(401);
  });

  test('admin can see attendance across all employees', async () => {
    await createAdmin(db);

    const empAgent = request.agent(app);
    await empAgent.post('/api/auth/register').send({
      name: 'Employee One',
      email: 'employee1@example.com',
      password: 'password123',
    });
    await empAgent
      .post('/api/attendance/clock-in')
      .send({ lat: 10, lon: 20, address: 'Office A' });

    const adminAgent = request.agent(app);
    await adminAgent
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'adminpass' });

    const res = await adminAgent.get('/api/admin/attendance');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].user_email).toBe('employee1@example.com');
    expect(res.body[0].clock_in_address).toBe('Office A');
  });

  test('admin can filter attendance by user', async () => {
    await createAdmin(db);

    const empA = request.agent(app);
    const regA = await empA.post('/api/auth/register').send({
      name: 'Employee A',
      email: 'a@example.com',
      password: 'password123',
    });
    await empA.post('/api/attendance/clock-in').send({ lat: 1, lon: 1 });

    const empB = request.agent(app);
    await empB.post('/api/auth/register').send({
      name: 'Employee B',
      email: 'b@example.com',
      password: 'password123',
    });
    await empB.post('/api/attendance/clock-in').send({ lat: 2, lon: 2 });

    const adminAgent = request.agent(app);
    await adminAgent
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'adminpass' });

    const res = await adminAgent.get(`/api/admin/attendance?userId=${regA.body.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].user_email).toBe('a@example.com');
  });

  test('admin can list all users', async () => {
    await createAdmin(db);
    const agent = request.agent(app);
    await agent
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'adminpass' });

    const res = await agent.get('/api/admin/users');
    expect(res.status).toBe(200);
    expect(res.body.map((u) => u.email)).toContain('admin@example.com');
  });
});
