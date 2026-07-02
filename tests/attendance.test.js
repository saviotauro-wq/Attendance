const request = require('supertest');
const { buildApp } = require('./helpers');

async function registerAndLogin(app, overrides = {}) {
  const agent = request.agent(app);
  const payload = {
    name: 'Employee One',
    email: 'employee@example.com',
    password: 'password123',
    ...overrides,
  };
  await agent.post('/api/auth/register').send(payload);
  return agent;
}

describe('attendance', () => {
  let app;

  beforeEach(() => {
    ({ app } = buildApp());
  });

  test('requires authentication', async () => {
    const res = await request(app).post('/api/attendance/clock-in').send({});
    expect(res.status).toBe(401);
  });

  test('clocks in with time and location', async () => {
    const agent = await registerAndLogin(app);

    const res = await agent
      .post('/api/attendance/clock-in')
      .send({ lat: 12.9716, lon: 77.5946, address: 'Bengaluru, India' });

    expect(res.status).toBe(201);
    expect(res.body.clock_in_time).toBeTruthy();
    expect(res.body.clock_in_lat).toBeCloseTo(12.9716);
    expect(res.body.clock_in_lon).toBeCloseTo(77.5946);
    expect(res.body.clock_in_address).toBe('Bengaluru, India');
    expect(res.body.clock_out_time).toBeNull();
  });

  test('rejects a second clock-in while already clocked in', async () => {
    const agent = await registerAndLogin(app);
    await agent.post('/api/attendance/clock-in').send({ lat: 1, lon: 1 });

    const res = await agent.post('/api/attendance/clock-in').send({ lat: 2, lon: 2 });
    expect(res.status).toBe(409);
  });

  test('clocks out and records end time and location', async () => {
    const agent = await registerAndLogin(app);
    await agent.post('/api/attendance/clock-in').send({ lat: 1, lon: 1, address: 'Start' });

    const res = await agent
      .post('/api/attendance/clock-out')
      .send({ lat: 2, lon: 2, address: 'End' });

    expect(res.status).toBe(200);
    expect(res.body.clock_out_time).toBeTruthy();
    expect(res.body.clock_out_address).toBe('End');
  });

  test('rejects clock-out when not clocked in', async () => {
    const agent = await registerAndLogin(app);
    const res = await agent.post('/api/attendance/clock-out').send({});
    expect(res.status).toBe(409);
  });

  test('rejects invalid coordinates', async () => {
    const agent = await registerAndLogin(app);
    const res = await agent.post('/api/attendance/clock-in').send({ lat: 999, lon: 1 });
    expect(res.status).toBe(400);
  });

  test('status reflects clocked in/out state', async () => {
    const agent = await registerAndLogin(app);

    let status = await agent.get('/api/attendance/status');
    expect(status.body.clockedIn).toBe(false);

    await agent.post('/api/attendance/clock-in').send({ lat: 1, lon: 1 });
    status = await agent.get('/api/attendance/status');
    expect(status.body.clockedIn).toBe(true);

    await agent.post('/api/attendance/clock-out').send({ lat: 1, lon: 1 });
    status = await agent.get('/api/attendance/status');
    expect(status.body.clockedIn).toBe(false);
  });

  test('history only returns the current user records', async () => {
    const agentA = await registerAndLogin(app, { email: 'a@example.com' });
    const agentB = await registerAndLogin(app, { email: 'b@example.com', name: 'B' });

    await agentA.post('/api/attendance/clock-in').send({ lat: 1, lon: 1 });
    await agentB.post('/api/attendance/clock-in').send({ lat: 2, lon: 2 });

    const historyA = await agentA.get('/api/attendance/me');
    expect(historyA.body).toHaveLength(1);

    const historyB = await agentB.get('/api/attendance/me');
    expect(historyB.body).toHaveLength(1);
  });
});
