import request from 'supertest';

export async function registerUser(app, { name = 'Test User', email, password = 'password123' } = {}) {
  const res = await request(app).post('/api/auth/register').send({ name, email, password });
  if (res.status !== 201) {
    throw new Error(`registerUser failed (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return res.body;
}

export async function createBot(app, token, overrides = {}) {
  const res = await request(app)
    .post('/api/bots')
    .set('Authorization', `Bearer ${token}`)
    .send({ businessName: 'Test Bakery', ...overrides });
  if (res.status !== 201) {
    throw new Error(`createBot failed (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return res.body.bot;
}
