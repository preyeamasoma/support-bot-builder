import { afterEach, before, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import request from 'supertest';
import { config } from '../config.js';
import { getDb } from '../db/index.js';
import { createTestApp } from './helpers/app.mjs';
import { createBot, registerUser } from './helpers/api.mjs';
import {
  buildLeadEmail,
  escapeHtml,
  sendLeadEmailNotification,
  setMailTransportFactoryForTests,
} from '../notifications/email.js';
import {
  WEBHOOK_EVENT_HEADER,
  WEBHOOK_SIGNATURE_HEADER,
  buildWebhookPayload,
  deliverWebhook,
  signWebhookPayload,
} from '../notifications/webhook.js';
import { flushPendingNotifications, scheduleLeadNotifications } from '../notifications/dispatch.js';

const app = createTestApp();
const originalFetch = globalThis.fetch;
const originalLog = console.log;
const originalError = console.error;
const originalWarn = console.warn;

let owner;
let owner2;
let bot;

const SAMPLE_CONVERSATION_URL =
  'http://localhost:5173/dashboard?bot=bot-1&tab=conversations&conversation=conv-1';

function resetSmtpConfig() {
  config.smtpHost = '';
  config.smtpPort = 587;
  config.smtpUser = '';
  config.smtpPass = '';
  config.mailFrom = '';
}

async function patchBot(botId, token, body) {
  return request(app)
    .patch(`/api/bots/${botId}`)
    .set('Authorization', `Bearer ${token}`)
    .send(body);
}

before(async () => {
  resetSmtpConfig();
  owner = await registerUser(app, {
    name: 'Notify Owner',
    email: 'notify-owner@test.example',
  });
  owner2 = await registerUser(app, {
    name: 'Other Owner',
    email: 'other-owner@test.example',
  });
  bot = await createBot(app, owner.token, { businessName: "Notify Owner's Bakery" });
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  setMailTransportFactoryForTests(null);
  resetSmtpConfig();
  console.log = originalLog;
  console.error = originalError;
  console.warn = originalWarn;
});

test('lead email includes visitor details, dashboard link, and escapes HTML', () => {
  const lead = {
    id: 'lead-1',
    name: `<img src=x onerror="alert('x')">Alice & Bob`,
    email: `visitor+<tag>@example.com`,
    message: `<script>alert("hi")</script>\nLine <b>2</b> & "quoted" 'single'`,
  };

  const { subject, text, html } = buildLeadEmail({
    bot: { businessName: `Bob's <Bakery>` },
    lead,
    conversationUrl: SAMPLE_CONVERSATION_URL,
  });

  assert.match(subject, /^New lead for/);
  assert.ok(!subject.includes('\n') && !subject.includes('\r'));
  assert.ok(subject.includes('Alice & Bob'));

  assert.ok(text.includes(lead.name));
  assert.ok(text.includes(lead.email));
  assert.ok(text.includes('<script>alert("hi")</script>'));
  assert.ok(text.includes(SAMPLE_CONVERSATION_URL));

  assert.ok(html.includes('&lt;script&gt;alert(&quot;hi&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;b&gt;2&lt;/b&gt; &amp; &quot;quoted&quot; &#39;single&#39;'));
  assert.ok(html.includes('&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;Alice &amp; Bob'));
  assert.ok(html.includes('Bob&#39;s &lt;Bakery&gt;'));
  assert.ok(html.includes('visitor+&lt;tag&gt;@example.com'));
  assert.ok(html.includes(escapeHtml(SAMPLE_CONVERSATION_URL)));
  assert.ok(!html.includes('<script>alert'));
  assert.ok(!html.includes('<img src=x'));
});

test('escapeHtml handles all HTML-sensitive characters', () => {
  assert.equal(escapeHtml(`<a href="x" title='y'>&</a>`), '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  assert.equal(escapeHtml(null), '');
});

test('unconfigured SMTP logs the lead notification to the console instead of crashing', async () => {
  const logs = [];
  console.log = (...args) => logs.push(args.join(' '));

  const result = await sendLeadEmailNotification({
    bot: { businessName: 'Console Bakery' },
    lead: {
      id: 'lead-console',
      name: 'Console Visitor',
      email: 'console-visitor@example.com',
      message: 'Please call me.',
    },
    conversationUrl: SAMPLE_CONVERSATION_URL,
    to: 'owner@test.example',
  });

  assert.equal(result.ok, true);
  assert.equal(result.mode, 'console');
  assert.ok(
    logs.some(
      (line) =>
        line.includes('[Lead Notification]') &&
        line.includes('owner@test.example') &&
        line.includes('console-visitor@example.com') &&
        line.includes(SAMPLE_CONVERSATION_URL)
    )
  );
});

test('configured SMTP sends the built message to the chosen recipient', async () => {
  config.smtpHost = 'smtp.test.example';
  config.smtpPort = 587;
  config.smtpUser = 'smtp-user';
  config.smtpPass = 'smtp-pass';
  config.mailFrom = 'leads@test.example';

  let sent = null;
  setMailTransportFactoryForTests(() => ({
    sendMail: async (message) => {
      sent = message;
      return { messageId: 'test-message-id' };
    },
  }));

  const result = await sendLeadEmailNotification({
    bot: { businessName: 'SMTP Bakery' },
    lead: {
      id: 'lead-smtp',
      name: 'Visitor <One>',
      email: 'visitor@test.example',
      message: 'Hello & welcome',
    },
    conversationUrl: SAMPLE_CONVERSATION_URL,
    to: 'alerts@test.example',
  });

  assert.equal(result.ok, true);
  assert.equal(result.mode, 'smtp');
  assert.equal(sent.from, 'leads@test.example');
  assert.equal(sent.to, 'alerts@test.example');
  assert.match(sent.subject, /SMTP Bakery/);
  assert.ok(sent.text.includes('visitor@test.example'));
  assert.ok(sent.html.includes('Visitor &lt;One&gt;'));
  assert.ok(sent.html.includes('Hello &amp; welcome'));
});

test('SMTP failures are caught and reported without throwing', async () => {
  config.smtpHost = 'smtp.test.example';
  config.mailFrom = 'leads@test.example';
  setMailTransportFactoryForTests(() => ({
    sendMail: async () => {
      throw new Error('SMTP offline');
    },
  }));
  const errors = [];
  console.error = (...args) => errors.push(args.join(' '));

  const result = await sendLeadEmailNotification({
    bot: { businessName: 'SMTP Bakery' },
    lead: { id: 'lead-fail', name: 'Visitor', email: 'visitor@test.example', message: 'Hi' },
    conversationUrl: SAMPLE_CONVERSATION_URL,
    to: 'alerts@test.example',
  });

  assert.equal(result.ok, false);
  assert.match(result.error, /SMTP offline/);
  assert.ok(errors.some((line) => line.includes('Failed to send lead email')));
});

test('webhook payload is signed with HMAC-SHA256 over the raw body', async () => {
  const payload = buildWebhookPayload({
    event: 'lead.created',
    botId: 'bot-1',
    lead: {
      id: 'lead-1',
      name: 'Visitor & Co',
      email: 'visitor@test.example',
      message: 'Need help <today>',
      conversationId: 'conv-1',
    },
    conversationUrl: SAMPLE_CONVERSATION_URL,
    createdAt: '2026-01-02T03:04:05.000Z',
  });

  assert.equal(payload.event, 'lead.created');
  assert.equal(payload.bot_id, 'bot-1');
  assert.equal(payload.lead.name, 'Visitor & Co');
  assert.equal(payload.lead.conversation_id, 'conv-1');
  assert.equal(payload.conversation_url, SAMPLE_CONVERSATION_URL);
  assert.equal(payload.created_at, '2026-01-02T03:04:05.000Z');

  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return new Response('ok', { status: 200 });
  };

  const secret = 'webhook-signing-secret-for-tests';
  const result = await deliverWebhook({
    url: 'http://93.184.216.34/hooks/leads',
    secret,
    payload,
  });

  assert.equal(result.ok, true);
  assert.equal(result.status, 200);
  assert.equal(calls.length, 1);

  const [{ url, options }] = calls;
  assert.equal(url, 'http://93.184.216.34/hooks/leads');
  assert.equal(options.method, 'POST');
  assert.equal(options.redirect, 'manual');
  assert.equal(options.headers['Content-Type'], 'application/json');
  assert.equal(options.headers[WEBHOOK_EVENT_HEADER], 'lead.created');
  assert.deepEqual(JSON.parse(options.body), payload);

  const expectedSignature = `sha256=${crypto
    .createHmac('sha256', secret)
    .update(options.body, 'utf8')
    .digest('hex')}`;
  assert.equal(options.headers[WEBHOOK_SIGNATURE_HEADER], expectedSignature);
  assert.equal(options.headers[WEBHOOK_SIGNATURE_HEADER], signWebhookPayload(secret, options.body));
});

test('webhook retries once on failure and never follows redirects', async () => {
  const payload = buildWebhookPayload({
    botId: 'bot-1',
    lead: { id: 'lead-2', name: 'Retry Visitor', email: 'retry@test.example', message: 'Hi' },
    conversationUrl: SAMPLE_CONVERSATION_URL,
  });

  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return new Response('down', { status: 500 });
  };

  const failure = await deliverWebhook({
    url: 'http://93.184.216.34/hook',
    secret: 'secret',
    payload,
  });

  assert.equal(failure.ok, false);
  assert.equal(failure.attempts, 2);
  assert.equal(calls.length, 2);
  assert.match(failure.error, /HTTP 500/);

  const redirectCalls = [];
  globalThis.fetch = async (url, options) => {
    redirectCalls.push({ url, options });
    return new Response(null, {
      status: 302,
      headers: { location: 'http://127.0.0.1:4321/internal' },
    });
  };

  const redirectResult = await deliverWebhook({
    url: 'http://93.184.216.34/redirect',
    secret: 'secret',
    payload,
  });

  assert.equal(redirectResult.ok, false);
  assert.equal(redirectResult.attempts, 2);
  assert.equal(redirectCalls.length, 2);
  assert.match(redirectResult.error, /redirect/i);
  assert.deepEqual(
    redirectCalls.map((call) => call.url),
    ['http://93.184.216.34/redirect', 'http://93.184.216.34/redirect']
  );
});

test('webhook delivery to private or local addresses is blocked without fetching', async () => {
  let fetchCalled = false;
  globalThis.fetch = async () => {
    fetchCalled = true;
    return new Response('ok', { status: 200 });
  };

  const payload = buildWebhookPayload({
    botId: 'bot-1',
    lead: { id: 'lead-3', name: 'Blocked Visitor', email: 'blocked@test.example', message: 'Hi' },
    conversationUrl: SAMPLE_CONVERSATION_URL,
  });

  for (const url of [
    'http://127.0.0.1:4321/hook',
    'http://localhost:4321/hook',
    'http://[::1]:4321/hook',
    'http://169.254.169.254/latest/meta-data',
  ]) {
    const result = await deliverWebhook({ url, secret: 'secret', payload });
    assert.equal(result.ok, false, `${url} should be blocked`);
    assert.equal(result.blocked, true, `${url} should be flagged as blocked`);
    assert.match(result.error, /private or local/i);
  }
  assert.equal(fetchCalled, false);
});

test('bot notification settings default to the owner email and validate input', async () => {
  assert.equal(bot.notifyEmail, owner.user.email);
  assert.equal(bot.notifyEmailEnabled, true);
  assert.equal(bot.notifyWebhookUrl, '');
  assert.match(bot.notifyWebhookSecret, /^[0-9a-f]{64}$/);

  const columns = getDb().prepare('PRAGMA table_info(bots)').all().map((col) => col.name);
  for (const column of [
    'notify_email',
    'notify_email_enabled',
    'notify_webhook_url',
    'notify_webhook_secret',
  ]) {
    assert.ok(columns.includes(column), `missing bots.${column}`);
  }

  assert.equal((await patchBot(bot.id, owner.token, { notifyEmail: 'not-an-email' })).status, 400);
  assert.equal(
    (await patchBot(bot.id, owner.token, { notifyWebhookUrl: 'ftp://example.com/hook' })).status,
    400
  );
  assert.equal((await patchBot(bot.id, owner.token, { notifyWebhookUrl: 'not a url' })).status, 400);
  assert.equal((await patchBot(bot.id, owner.token, { notifyEmailEnabled: 'yes' })).status, 400);

  const updated = await patchBot(bot.id, owner.token, {
    notifyEmail: 'Alerts@Example.com',
    notifyEmailEnabled: false,
    notifyWebhookUrl: 'https://hooks.example.com/leads',
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.bot.notifyEmail, 'alerts@example.com');
  assert.equal(updated.body.bot.notifyEmailEnabled, false);
  assert.equal(updated.body.bot.notifyWebhookUrl, 'https://hooks.example.com/leads');

  // Restore defaults for later tests.
  const restored = await patchBot(bot.id, owner.token, {
    notifyEmail: owner.user.email,
    notifyEmailEnabled: true,
    notifyWebhookUrl: '',
  });
  assert.equal(restored.status, 200);
});

test('owners can regenerate a per-bot webhook secret, but other users cannot', async () => {
  const oldSecret = bot.notifyWebhookSecret;

  const forbidden = await request(app)
    .post(`/api/bots/${bot.id}/notifications/regenerate-secret`)
    .set('Authorization', `Bearer ${owner2.token}`);
  assert.equal(forbidden.status, 404);

  const unauthenticated = await request(app).post(
    `/api/bots/${bot.id}/notifications/regenerate-secret`
  );
  assert.equal(unauthenticated.status, 401);

  const res = await request(app)
    .post(`/api/bots/${bot.id}/notifications/regenerate-secret`)
    .set('Authorization', `Bearer ${owner.token}`);
  assert.equal(res.status, 200);
  assert.match(res.body.bot.notifyWebhookSecret, /^[0-9a-f]{64}$/);
  assert.notEqual(res.body.bot.notifyWebhookSecret, oldSecret);

  const fetched = await request(app)
    .get(`/api/bots/${bot.id}`)
    .set('Authorization', `Bearer ${owner.token}`);
  assert.equal(fetched.status, 200);
  assert.equal(fetched.body.bot.notifyWebhookSecret, res.body.bot.notifyWebhookSecret);
});

test('test notification endpoint reports console email fallback and blocks private webhooks', async () => {
  const privateBot = await createBot(app, owner.token, { businessName: 'Private Hook Bakery' });
  const patched = await patchBot(privateBot.id, owner.token, {
    notifyEmail: 'alerts@test.example',
    notifyEmailEnabled: true,
    notifyWebhookUrl: 'http://127.0.0.1:4321/hook',
  });
  assert.equal(patched.status, 200);

  let fetchCalled = false;
  globalThis.fetch = async () => {
    fetchCalled = true;
    return new Response('ok', { status: 200 });
  };
  const logs = [];
  console.log = (...args) => logs.push(args.join(' '));

  const res = await request(app)
    .post(`/api/bots/${privateBot.id}/notifications/test`)
    .set('Authorization', `Bearer ${owner.token}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.ok, false);
  assert.equal(res.body.results.email.ok, true);
  assert.equal(res.body.results.email.mode, 'console');
  assert.equal(res.body.results.webhook.ok, false);
  assert.equal(res.body.results.webhook.blocked, true);
  assert.match(res.body.results.webhook.error, /private or local/i);
  assert.equal(fetchCalled, false);
  assert.ok(logs.some((line) => line.includes('test lead notification') && line.includes('alerts@test.example')));

  // Another user cannot trigger the test endpoint.
  const forbidden = await request(app)
    .post(`/api/bots/${privateBot.id}/notifications/test`)
    .set('Authorization', `Bearer ${owner2.token}`);
  assert.equal(forbidden.status, 404);
});

test('test notification endpoint rejects when no channel is enabled', async () => {
  const silentBot = await createBot(app, owner.token, { businessName: 'Silent Bot' });
  await patchBot(silentBot.id, owner.token, { notifyEmailEnabled: false, notifyWebhookUrl: '' });

  const res = await request(app)
    .post(`/api/bots/${silentBot.id}/notifications/test`)
    .set('Authorization', `Bearer ${owner.token}`);
  assert.equal(res.status, 400);
  assert.match(res.body.error, /Enable lead emails or add a webhook URL/i);
});

test(
  'lead submission returns immediately while notifications run async, and failures do not break it',
  { timeout: 8000 },
  async () => {
    const failBot = await createBot(app, owner.token, { businessName: 'Failure Bakery' });
    const patched = await patchBot(failBot.id, owner.token, {
      notifyEmail: 'alerts@test.example',
      notifyEmailEnabled: true,
      notifyWebhookUrl: 'http://93.184.216.34/hook',
    });
    assert.equal(patched.status, 200);

    config.smtpHost = 'smtp.test.example';
    config.mailFrom = 'leads@test.example';
    setMailTransportFactoryForTests(() => ({
      sendMail: async () => {
        throw new Error('SMTP down');
      },
    }));

    // Hold the webhook attempt open until after the lead response arrives;
    // if the route awaited notifications, this test would hit its timeout.
    let releaseFetch = null;
    let fetchCalls = 0;
    globalThis.fetch = (url, options) => {
      fetchCalls += 1;
      return new Promise((resolve) => {
        releaseFetch = () => resolve(new Response('down', { status: 500 }));
        options?.signal?.addEventListener(
          'abort',
          () => resolve(new Response('aborted', { status: 500 })),
          { once: true }
        );
      });
    };

    const errors = [];
    const warnings = [];
    console.error = (...args) => errors.push(args.join(' '));
    console.warn = (...args) => warnings.push(args.join(' '));

    const res = await request(app).post(`/api/widget/${failBot.id}/leads`).send({
      sessionId: 'notify-session-1',
      name: 'Async Visitor',
      email: 'async-visitor@test.example',
      message: 'Please email me a quote.',
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.ok, true);

    // Let the webhook attempt start, then fail both attempts (retry once).
    for (let i = 0; i < 100 && fetchCalls === 0; i += 1) {
      await new Promise((resolve) => setImmediate(resolve));
    }
    assert.equal(fetchCalls, 1);
    releaseFetch();

    for (let i = 0; i < 100 && fetchCalls === 1; i += 1) {
      await new Promise((resolve) => setImmediate(resolve));
    }
    assert.equal(fetchCalls, 2);
    releaseFetch();

    await flushPendingNotifications();

    const leadsRes = await request(app)
      .get(`/api/bots/${failBot.id}/leads`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(leadsRes.status, 200);
    assert.equal(leadsRes.body.leads.length, 1);
    assert.equal(leadsRes.body.leads[0].name, 'Async Visitor');
    assert.equal(leadsRes.body.leads[0].email, 'async-visitor@test.example');
    assert.ok(errors.some((line) => line.includes('Failed to send lead email')));
    assert.ok(warnings.some((line) => line.includes('Webhook endpoint returned HTTP 500')));
  }
);

test('scheduleLeadNotifications tracks pending work until delivery settles', async () => {
  let releaseFetch;
  globalThis.fetch = (url, options) =>
    new Promise((resolve) => {
      releaseFetch = () => resolve(new Response('ok', { status: 200 }));
      options?.signal?.addEventListener('abort', () => resolve(new Response('aborted', { status: 500 })), {
        once: true,
      });
    });

  const logs = [];
  console.log = (...args) => logs.push(args.join(' '));

  scheduleLeadNotifications({
    bot: {
      id: 'tracked-bot',
      businessName: 'Tracked Bakery',
      notifyEmail: 'alerts@test.example',
      notifyEmailEnabled: true,
      notifyWebhookUrl: 'http://93.184.216.34/hook',
      notifyWebhookSecret: 'tracked-secret',
      ownerEmail: 'owner@test.example',
    },
    lead: {
      id: 'lead-tracked',
      name: 'Tracked Visitor',
      email: 'tracked@test.example',
      message: 'Tracking.',
      conversationId: null,
    },
  });

  for (let i = 0; i < 100 && !releaseFetch; i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  assert.ok(releaseFetch, 'webhook delivery should have started');
  releaseFetch();
  await flushPendingNotifications();

  assert.ok(logs.some((line) => line.includes('[Lead Notification]') && line.includes('alerts@test.example')));
});
