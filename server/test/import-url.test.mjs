import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createTestApp } from './helpers/app.mjs';
import { createBot, registerUser } from './helpers/api.mjs';

const app = createTestApp();
let token;
let botId;

before(async () => {
  const owner = await registerUser(app, { name: 'Import Owner', email: 'import-owner@test.example' });
  token = owner.token;
  const bot = await createBot(app, token, { businessName: 'Import Bakery' });
  botId = bot.id;
});

function importUrl(url) {
  return request(app)
    .post(`/api/bots/${botId}/import-url`)
    .set('Authorization', `Bearer ${token}`)
    .send({ url });
}

test('rejects localhost', async () => {
  const res = await importUrl('http://localhost:4321/page');
  assert.equal(res.status, 400);
  assert.match(res.body.error, /private or local/i);
});

test('rejects 127.0.0.1', async () => {
  const res = await importUrl('http://127.0.0.1:4321/page');
  assert.equal(res.status, 400);
  assert.match(res.body.error, /private or local/i);
});

test('rejects 0.0.0.0', async () => {
  const res = await importUrl('http://0.0.0.0:4321/page');
  assert.equal(res.status, 400);
  assert.match(res.body.error, /private or local/i);
});

test('rejects IPv6 loopback and IPv4-mapped loopback', async () => {
  for (const url of ['http://[::1]:4321/page', 'http://[::ffff:127.0.0.1]:4321/page']) {
    const res = await importUrl(url);
    assert.equal(res.status, 400, `${url} should be rejected`);
    assert.match(res.body.error, /private or local/i);
  }
});

test('rejects a redirect from a public address to a private address without fetching it', async () => {
  const originalFetch = globalThis.fetch;
  const fetchedUrls = [];

  // Offline stand-in for a public host that responds with a redirect to 127.0.0.1.
  // 93.184.216.34 is a public IP literal, so validation of hop 0 needs no DNS.
  globalThis.fetch = async (url) => {
    fetchedUrls.push(String(url));
    return new Response(null, {
      status: 302,
      headers: { location: 'http://127.0.0.1:4321/internal' },
    });
  };

  try {
    const res = await importUrl('http://93.184.216.34/redirect');

    assert.equal(res.status, 400);
    assert.match(res.body.error, /private or local/i);
    assert.deepEqual(fetchedUrls, ['http://93.184.216.34/redirect']);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
