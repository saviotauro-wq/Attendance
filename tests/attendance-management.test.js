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

async function loginAsAdmin(app) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email: 'admin@example.com', password: 'adminpass' });
  return agent;
}

describe('date range filtering', () => {
  let app, db;

  beforeEach(async () => {
    ({ app, db } = buildApp());
    await createAdmin(db);
  });

  test('employee history rejects an invalid date', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      name: 'Employee',
      email: 'emp@example.com',
      password: 'password123',
    });

    const res = await agent.get('/api/attendance/me?from=not-a-date');
    expect(res.status).toBe(400);
  });

  test('admin attendance list filters by from/to', async () => {
    const empAgent = request.agent(app);
    await empAgent.post('/api/auth/register').send({
      name: 'Employee',
      email: 'emp@example.com',
      password: 'password123',
    });
    await empAgent.post('/api/attendance/clock-in').send({ lat: 1, lon: 1 });
    await empAgent.post('/api/attendance/clock-out').send({ lat: 1, lon: 1 });

    const adminAgent = await loginAsAdmin(app);

    const future = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const past = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const noneInFuture = await adminAgent.get(`/api/admin/attendance?from=${future}`);
    expect(noneInFuture.body).toHaveLength(0);

    const includesToday = await adminAgent.get(`/api/admin/attendance?from=${past}`);
    expect(includesToday.body).toHaveLength(1);
  });

  test('rejects from after to', async () => {
    const adminAgent = await loginAsAdmin(app);
    const res = await adminAgent.get(
      '/api/admin/attendance?from=2026-06-01&to=2026-01-01'
    );
    expect(res.status).toBe(400);
  });
});

describe('CSV export', () => {
  let app, db;

  beforeEach(async () => {
    ({ app, db } = buildApp());
    await createAdmin(db);
  });

  test('employee can export their own history as CSV', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      name: 'Employee',
      email: 'emp@example.com',
      password: 'password123',
    });
    await agent
      .post('/api/attendance/clock-in')
      .send({ lat: 1, lon: 2, address: 'Home Office' });

    const res = await agent.get('/api/attendance/me/export');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.text).toContain('Start Time,Start Latitude');
    expect(res.text).toContain('Home Office');
  });

  test('admin can export all attendance as CSV', async () => {
    const empAgent = request.agent(app);
    await empAgent.post('/api/auth/register').send({
      name: 'Employee',
      email: 'emp@example.com',
      password: 'password123',
    });
    await empAgent.post('/api/attendance/clock-in').send({ lat: 1, lon: 2, address: 'Office' });

    const adminAgent = await loginAsAdmin(app);
    const res = await adminAgent.get('/api/admin/attendance/export');

    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toMatch(/attachment/);
    expect(res.text).toContain('Employee,Email,Start Time');
    expect(res.text).toContain('emp@example.com');
  });

  test('csv escapes commas and quotes in address fields', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      name: 'Employee',
      email: 'emp@example.com',
      password: 'password123',
    });
    await agent
      .post('/api/attendance/clock-in')
      .send({ lat: 1, lon: 2, address: '123 Main St, Suite "A"' });

    const res = await agent.get('/api/attendance/me/export');
    expect(res.text).toContain('"123 Main St, Suite ""A"""');
  });
});

describe('edit and delete attendance records', () => {
  let app, db;

  beforeEach(async () => {
    ({ app, db } = buildApp());
    await createAdmin(db);
  });

  test('non-admin cannot edit or delete records', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      name: 'Employee',
      email: 'emp@example.com',
      password: 'password123',
    });
    const clockIn = await agent.post('/api/attendance/clock-in').send({ lat: 1, lon: 1 });

    const editRes = await agent
      .patch(`/api/admin/attendance/${clockIn.body.id}`)
      .send({ clock_in_address: 'Hacked' });
    expect(editRes.status).toBe(403);

    const deleteRes = await agent.delete(`/api/admin/attendance/${clockIn.body.id}`);
    expect(deleteRes.status).toBe(403);
  });

  test('admin can edit a record to fix a missed clock-out', async () => {
    const empAgent = request.agent(app);
    await empAgent.post('/api/auth/register').send({
      name: 'Employee',
      email: 'emp@example.com',
      password: 'password123',
    });
    const clockIn = await empAgent.post('/api/attendance/clock-in').send({ lat: 1, lon: 1 });

    const adminAgent = await loginAsAdmin(app);
    const res = await adminAgent.patch(`/api/admin/attendance/${clockIn.body.id}`).send({
      clock_out_time: new Date().toISOString(),
      clock_out_lat: 2,
      clock_out_lon: 2,
      clock_out_address: 'Fixed by admin',
    });

    expect(res.status).toBe(200);
    expect(res.body.clock_out_address).toBe('Fixed by admin');
  });

  test('rejects edit where end time precedes start time', async () => {
    const empAgent = request.agent(app);
    await empAgent.post('/api/auth/register').send({
      name: 'Employee',
      email: 'emp@example.com',
      password: 'password123',
    });
    const clockIn = await empAgent.post('/api/attendance/clock-in').send({ lat: 1, lon: 1 });

    const adminAgent = await loginAsAdmin(app);
    const res = await adminAgent.patch(`/api/admin/attendance/${clockIn.body.id}`).send({
      clock_out_time: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    });

    expect(res.status).toBe(400);
  });

  test('editing a non-existent record returns 404', async () => {
    const adminAgent = await loginAsAdmin(app);
    const res = await adminAgent.patch('/api/admin/attendance/999').send({
      clock_in_address: 'Nowhere',
    });
    expect(res.status).toBe(404);
  });

  test('admin can delete a record', async () => {
    const empAgent = request.agent(app);
    await empAgent.post('/api/auth/register').send({
      name: 'Employee',
      email: 'emp@example.com',
      password: 'password123',
    });
    const clockIn = await empAgent.post('/api/attendance/clock-in').send({ lat: 1, lon: 1 });

    const adminAgent = await loginAsAdmin(app);
    const del = await adminAgent.delete(`/api/admin/attendance/${clockIn.body.id}`);
    expect(del.status).toBe(204);

    const list = await adminAgent.get('/api/admin/attendance');
    expect(list.body).toHaveLength(0);
  });

  test('deleting a non-existent record returns 404', async () => {
    const adminAgent = await loginAsAdmin(app);
    const res = await adminAgent.delete('/api/admin/attendance/999');
    expect(res.status).toBe(404);
  });
});
