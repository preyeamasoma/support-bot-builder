import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

// Override the harness defaults before app/config modules are loaded.
process.env.CHAT_RATE_LIMIT_PER_IP = '100';
process.env.CHAT_RATE_LIMIT_PER_BOT = '2';
process.env.CHAT_DAILY_CAP_PER_SESSION = '100';
process.env.CHAT_DAILY_CAP_PER_BOT = '100';
process.env.RATE_LIMIT_WINDOW_MS = '60000';

const { createTestApp } = await import('./helpers/app.mjs');
const { createBot, registerUser } = await import('./helpers/api.mjs');

const app = createTestApp();
let botId;

before(async () => {
  const owner = await registerUser(app, { name: 'Bot Rate Owner', email: 'bot-rate-owner@test.example' });
  const bot = await createBot(app, owner.token, { businessName: 'Bot Rate Bakery' });
  botId = bot.id;
});

function sendChat(ip, sessionId) {
  return request(app)
    .post(`/api/chat/${botId}`)
    .set('X-Forwarded-For', ip)
    .send({ sessionId, message: 'Hello' });
}

test('per-bot rate limit returns 429 for the same bot and IP', async () => {
  const ip = '203.0.113.20';
  assert.equal((await sendChat(ip, 'bot-rate-session-1')).status, 200);
  assert.equal((await sendChat(ip, 'bot-rate-session-2')).status, 200);

  const blocked = await sendChat(ip, 'bot-rate-session-3');
  assert.equal(blocked.status, 429);
  assert.match(blocked.body.error, /assistant is receiving high traffic/i);
});

test('per-bot rate limit is keyed by bot AND IP, so another IP is unaffected', async () => {
  const res = await sendChat('203.0.113.21', 'bot-rate-other-ip');
  assert.equal(res.status, 200);
});
