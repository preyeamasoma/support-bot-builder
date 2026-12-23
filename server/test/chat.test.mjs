import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createTestApp } from './helpers/app.mjs';
import { createBot, registerUser } from './helpers/api.mjs';

const app = createTestApp();
let token;
let botId;

function postChat(body) {
  return request(app)
    .post(`/api/chat/${botId}`)
    .send(body)
    .buffer(true)
    .parse((res, callback) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => callback(null, data));
    });
}

function parseSse(raw) {
  return raw
    .split(/\r?\n\r?\n/)
    .map((block) => block.trim())
    .filter((block) => block.startsWith('data:'))
    .map((block) => JSON.parse(block.slice('data:'.length).trim()));
}

before(async () => {
  const owner = await registerUser(app, { name: 'Chat Owner', email: 'chat-owner@test.example' });
  token = owner.token;
  const bot = await createBot(app, token, { businessName: 'Chat Bakery' });
  botId = bot.id;

  const faq = await request(app)
    .post(`/api/bots/${botId}/faqs`)
    .set('Authorization', `Bearer ${token}`)
    .send({ question: 'What are your opening hours?', answer: 'We are open from 9 AM to 5 PM.' });
  assert.equal(faq.status, 201);
});

test('mock-mode message streams tokens and ends with a done event', async () => {
  const res = await postChat({ sessionId: 'stream-session', message: 'What are your opening hours?' });

  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /^text\/event-stream/);

  const events = parseSse(res.body);
  const tokenEvents = events.filter((event) => event.type === 'token');
  assert.ok(tokenEvents.length > 1, 'expected multiple streamed token events');

  const visibleText = tokenEvents.map((event) => event.text).join('');
  assert.match(visibleText, /9 AM to 5 PM/);

  const done = events.at(-1);
  assert.equal(done.type, 'done');
  assert.equal(done.unanswered, false);
});

test('strips the unanswered marker from visible text and sets unanswered: true', async () => {
  const res = await postChat({ sessionId: 'unanswered-session', message: 'Do you sell rocket fuel?' });

  assert.equal(res.status, 200);
  const events = parseSse(res.body);
  const tokenEvents = events.filter((event) => event.type === 'token');
  const visibleText = tokenEvents.map((event) => event.text).join('');

  assert.ok(visibleText.length > 0);
  assert.ok(!visibleText.includes('[[UNANSWERED]]'), 'marker must not leak into streamed tokens');
  assert.ok(!visibleText.includes('[['), 'partial marker fragments must not leak');

  const done = events.at(-1);
  assert.equal(done.type, 'done');
  assert.equal(done.unanswered, true);
});
