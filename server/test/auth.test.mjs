import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createTestApp } from './helpers/app.mjs';

const app = createTestApp();

const NEW_USER = {
  name: 'Alice Example',
  email: 'alice@test.example',
  password: 'password123',
};

test('register creates an account and returns a token', async () => {
  const res = await request(app).post('/api/auth/register').send(NEW_USER);

  assert.equal(res.status, 201);
  assert.equal(res.body.user.email, NEW_USER.email);
  assert.equal(res.body.user.name, NEW_USER.name);
  assert.equal(typeof res.body.token, 'string');
  assert.ok(res.body.token.length > 0);
  assert.equal(res.body.user.password_hash, undefined);
});

test('register rejects a password shorter than 8 characters', async () => {
  const res = await request(app).post('/api/auth/register').send({
    name: 'Short Pass',
    email: 'short-pass@test.example',
    password: 'short7!',
  });

  assert.equal(res.status, 400);
  assert.match(res.body.error, /at least 8 characters/i);
});

test('login succeeds with the correct password', async () => {
  const res = await request(app).post('/api/auth/login').send({
    email: NEW_USER.email,
    password: NEW_USER.password,
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.user.email, NEW_USER.email);
  assert.equal(typeof res.body.token, 'string');
  assert.ok(res.body.token.length > 0);
});

test('login fails with the wrong password using a generic error', async () => {
  const res = await request(app).post('/api/auth/login').send({
    email: NEW_USER.email,
    password: 'wrong-password-123',
  });

  assert.equal(res.status, 401);
  assert.equal(res.body.error, 'Invalid email or password.');
});

test('login fails with an unknown email using the same generic error', async () => {
  const res = await request(app).post('/api/auth/login').send({
    email: 'nobody@test.example',
    password: NEW_USER.password,
  });

  assert.equal(res.status, 401);
  assert.equal(res.body.error, 'Invalid email or password.');
});

test('protected route without a token returns 401', async () => {
  const res = await request(app).get('/api/bots');

  assert.equal(res.status, 401);
  assert.match(res.body.error, /authentication required/i);
});

test('protected route with an invalid token returns 401', async () => {
  const res = await request(app).get('/api/bots').set('Authorization', 'Bearer not-a-real-token');

  assert.equal(res.status, 401);
});
