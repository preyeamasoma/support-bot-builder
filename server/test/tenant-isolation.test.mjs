import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createTestApp } from './helpers/app.mjs';
import { createBot, registerUser } from './helpers/api.mjs';

const app = createTestApp();

let ownerA;
let ownerB;
let botId;

before(async () => {
  ownerA = await registerUser(app, { name: 'Owner A', email: 'owner-a@test.example' });
  ownerB = await registerUser(app, { name: 'Owner B', email: 'owner-b@test.example' });
  const bot = await createBot(app, ownerA.token, { businessName: "A's Bakery" });
  botId = bot.id;

  // Give the bot a conversation and a lead that user B must not be able to read.
  const chatRes = await request(app)
    .post(`/api/chat/${botId}`)
    .send({ sessionId: 'visitor-session-1', message: 'Hello there' });
  assert.equal(chatRes.status, 200);

  const leadRes = await request(app).post(`/api/widget/${botId}/leads`).send({
    name: 'Visitor One',
    email: 'visitor@test.example',
    message: 'Please call me back.',
    sessionId: 'visitor-session-1',
  });
  assert.equal(leadRes.status, 201);
});

test("user B gets 404 on user A's bot details", async () => {
  const res = await request(app).get(`/api/bots/${botId}`).set('Authorization', `Bearer ${ownerB.token}`);
  assert.equal(res.status, 404);
});

test("user B gets 404 on user A's conversations (list and detail)", async () => {
  const list = await request(app)
    .get(`/api/bots/${botId}/conversations`)
    .set('Authorization', `Bearer ${ownerB.token}`);
  assert.equal(list.status, 404);

  const conversations = await request(app)
    .get(`/api/bots/${botId}/conversations`)
    .set('Authorization', `Bearer ${ownerA.token}`);
  assert.equal(conversations.status, 200);
  assert.ok(conversations.body.conversations.length >= 1);

  const conversationId = conversations.body.conversations[0].id;
  const detail = await request(app)
    .get(`/api/bots/${botId}/conversations/${conversationId}`)
    .set('Authorization', `Bearer ${ownerB.token}`);
  assert.equal(detail.status, 404);
});

test("user B gets 404 on user A's leads", async () => {
  const res = await request(app).get(`/api/bots/${botId}/leads`).set('Authorization', `Bearer ${ownerB.token}`);
  assert.equal(res.status, 404);
});

test("user B gets 404 on user A's analytics", async () => {
  const res = await request(app).get(`/api/bots/${botId}/analytics`).set('Authorization', `Bearer ${ownerB.token}`);
  assert.equal(res.status, 404);
});

test("user B cannot update user A's bot", async () => {
  const update = await request(app)
    .patch(`/api/bots/${botId}`)
    .set('Authorization', `Bearer ${ownerB.token}`)
    .send({ businessName: 'Hijacked Bakery' });
  assert.equal(update.status, 404);

  const details = await request(app).get(`/api/bots/${botId}`).set('Authorization', `Bearer ${ownerA.token}`);
  assert.equal(details.status, 200);
  assert.equal(details.body.bot.businessName, "A's Bakery");
});

test("user B cannot delete user A's bot", async () => {
  const del = await request(app).delete(`/api/bots/${botId}`).set('Authorization', `Bearer ${ownerB.token}`);
  assert.equal(del.status, 404);

  const details = await request(app).get(`/api/bots/${botId}`).set('Authorization', `Bearer ${ownerA.token}`);
  assert.equal(details.status, 200);
  assert.equal(details.body.bot.businessName, "A's Bakery");
});
