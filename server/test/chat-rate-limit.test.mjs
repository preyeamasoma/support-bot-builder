import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

// Override the harness defaults before app/config modules are loaded.
process.env.CHAT_RATE_LIMIT_PER_IP = '3';
process.env.CHAT_RATE_LIMIT_PER_BOT = '100';
process.env.CHAT_DAILY_CAP_PER_SESSION = '100';
process.env.CHAT_DAILY_CAP_PER_BOT = '100';
process.env.RATE_LIMIT_WINDOW_MS = '60000';

const { createTestApp } = await import('./helpers/app.mjs');
const { createBot, registerUser } = await import('./helpers/api.mjs');

const app = createTestApp();
let botId;

before(async () => {
  const owner = await registerUser(app, { name: 'Rate Owner', email: 'rate-owner@test.example' });
  const bot = await createBot(app, owner.token, { businessName: 'Rate Bakery' });
  botId = bot.id;
});

function sendChat(ip, sessionId) {
  return request(app)
    .post(`/api/chat/${botId}`)
    .set('X-Forwarded-For', ip)
    .send({ sessionId, message: 'Hello' });
}

test('per-IP chat rate limit returns 429 after the configured number of messages', async () => {
  const ip = '203.0.113.10';
  for (let i = 1; i <= 3; i++) {
    const res = await sendChat(ip, `ip-rate-session-${i}`);
    assert.equal(res.status, 200, `message ${i} should be allowed`);
  }

  const blocked = await sendChat(ip, 'ip-rate-session-4');
  assert.equal(blocked.status, 429);
  assert.match(blocked.body.error, /too many messages from your IP address/i);
});

test('a rate-limited IP does not block chat for a different IP', async () => {
  const res = await sendChat('203.0.113.11', 'other-ip-session');
  assert.equal(res.status, 200);
});
