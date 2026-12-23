import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

// Override the harness defaults before app/config modules are loaded.
process.env.CHAT_DAILY_CAP_PER_SESSION = '2';
process.env.CHAT_DAILY_CAP_PER_BOT = '4';
process.env.CHAT_RATE_LIMIT_PER_IP = '100';
process.env.CHAT_RATE_LIMIT_PER_BOT = '100';
process.env.RATE_LIMIT_WINDOW_MS = '60000';

const { createTestApp } = await import('./helpers/app.mjs');
const { createBot, registerUser } = await import('./helpers/api.mjs');

const app = createTestApp();
let botId;

before(async () => {
  const owner = await registerUser(app, { name: 'Limits Owner', email: 'limits-owner@test.example' });
  const bot = await createBot(app, owner.token, { businessName: 'Limits Bakery' });
  botId = bot.id;
});

function sendChat(sessionId) {
  return request(app).post(`/api/chat/${botId}`).send({
    sessionId,
    message: 'What are your opening hours?',
  });
}

test('daily session message cap returns 429', async () => {
  const first = await sendChat('verify-daily-session');
  assert.equal(first.status, 200);
  const second = await sendChat('verify-daily-session');
  assert.equal(second.status, 200);

  const blocked = await sendChat('verify-daily-session');
  assert.equal(blocked.status, 429);
  assert.match(blocked.body.error, /daily message limit for this chat/i);
});

test('daily bot message cap returns 429', async () => {
  // The session-cap test above already used 2 of the bot's 4-message allowance.
  const first = await sendChat('verify-bot-cap-1');
  assert.equal(first.status, 200);
  const second = await sendChat('verify-bot-cap-2');
  assert.equal(second.status, 200);

  const blocked = await sendChat('verify-bot-cap-3');
  assert.equal(blocked.status, 429);
  assert.match(blocked.body.error, /assistant has reached its daily message limit/i);
});
