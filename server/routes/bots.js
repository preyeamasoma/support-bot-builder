import express from 'express';
import { randomBytes } from 'node:crypto';
import { v4 as uuidv4 } from 'uuid';
import { getDb, serializeBot } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { URL_FETCH_TIMEOUT_MS, validatePublicHttpUrl } from '../lib/urlSafety.js';
import { sendLeadNotifications } from '../notifications/dispatch.js';

const router = express.Router();
router.use(requireAuth);

const VALID_TONES = new Set(['friendly', 'professional', 'casual']);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidHttpUrl(value) {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function parseBooleanSetting(value, fallback) {
  if (value === undefined) return fallback;
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === 0) return Boolean(value);
  return null;
}

function validateNotifyEmail(value) {
  const email = String(value ?? '').trim().toLowerCase();
  if (email && (email.length > 180 || !EMAIL_RE.test(email))) {
    return { error: 'Please enter a valid notification email address.' };
  }
  return { value: email };
}

function validateNotifyWebhookUrl(value) {
  const webhookUrl = String(value ?? '').trim();
  if (!webhookUrl) return { value: '' };
  if (webhookUrl.length > 2000 || !isValidHttpUrl(webhookUrl)) {
    return { error: 'Webhook URL must be a valid http(s) URL.' };
  }
  return { value: webhookUrl };
}

function getOwnedBot(botId, userId) {
  const db = getDb();
  return db.prepare('SELECT * FROM bots WHERE id = ? AND user_id = ?').get(botId, userId);
}

function sanitizeStringArray(val, maxItems = 15, maxLen = 200) {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => String(item || '').trim())
    .filter(Boolean)
    .slice(0, maxItems)
    .map((item) => item.slice(0, maxLen));
}

function normalizeFaqKeywords(value) {
  const raw = Array.isArray(value) ? value.join(', ') : String(value ?? '');
  const cleaned = raw
    .split(/[,\r\n]+/)
    .map((keyword) => keyword.trim())
    .filter(Boolean)
    .join(', ')
    .slice(0, 1000);
  return cleaned || null;
}

const QUESTION_STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'has', 'have',
  'how', 'what', 'when', 'where', 'which', 'who', 'why', 'with', 'that', 'this',
  'from', 'they', 'will', 'your', 'about', 'there', 'their', 'would', 'could',
  'should', 'does', 'did', 'do', 'is', 'in', 'on', 'at', 'to', 'of', 'it', 'an',
]);

function normalizeQuestionTokens(text = '') {
  return new Set(
    String(text)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !QUESTION_STOP_WORDS.has(w))
  );
}

function areQuestionsSimilar(a, b) {
  const normA = a.trim().toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '');
  const normB = b.trim().toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '');
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  const setA = normalizeQuestionTokens(a);
  const setB = normalizeQuestionTokens(b);
  if (setA.size === 0 || setB.size === 0) return false;

  let overlap = 0;
  for (const token of setA) {
    if (setB.has(token)) overlap++;
  }
  const union = setA.size + setB.size - overlap;
  return union > 0 && overlap / union >= 0.5;
}

const IMPORT_MAX_REDIRECTS = 3;
const IMPORT_TIMEOUT_MS = URL_FETCH_TIMEOUT_MS;
const IMPORT_MAX_BYTES = 512 * 1024;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

async function readResponseTextLimited(response, maxBytes) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      const remaining = maxBytes - total;
      const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value;
      chunks.push(slice);
      total += slice.byteLength;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString('utf8');
}

function stripHtmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|br)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// List all bots belonging to the authenticated owner
router.get('/', (req, res) => {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM bots WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user.id);
  res.json({ bots: rows.map(serializeBot) });
});

// Create a new bot
router.post('/', (req, res) => {
  const businessName = String(req.body?.businessName || '').trim();
  const description = String(req.body?.description || '').trim().slice(0, 500);
  const tone = VALID_TONES.has(req.body?.tone) ? req.body.tone : 'friendly';
  const greetingMessage =
    String(req.body?.greetingMessage || '').trim().slice(0, 300) ||
    `Hi! Welcome to ${businessName || 'our support'}. How can I help you today?`;
  const brandColor = HEX_COLOR_RE.test(req.body?.brandColor || '') ? req.body.brandColor : '#2563eb';
  const logoUrl = String(req.body?.logoUrl || '').trim().slice(0, 2000);
  const businessInfo = String(req.body?.businessInfo || '').trim().slice(0, 15000);
  const quickReplies = sanitizeStringArray(req.body?.quickReplies, 6, 80);
  const allowedDomains = sanitizeStringArray(req.body?.allowedDomains, 20, 200);

  if (!businessName || businessName.length > 120) {
    return res.status(400).json({ error: 'Business name is required (max 120 chars).' });
  }

  const notifyEmailResult =
    req.body?.notifyEmail !== undefined
      ? validateNotifyEmail(req.body.notifyEmail)
      : { value: String(req.user.email || '').trim().toLowerCase() };
  if (notifyEmailResult.error) {
    return res.status(400).json({ error: notifyEmailResult.error });
  }
  const notifyEmail = notifyEmailResult.value || String(req.user.email || '').trim().toLowerCase();

  const notifyEmailEnabled = parseBooleanSetting(req.body?.notifyEmailEnabled, true);
  if (notifyEmailEnabled === null) {
    return res.status(400).json({ error: 'notifyEmailEnabled must be true or false.' });
  }

  const notifyWebhookResult = validateNotifyWebhookUrl(req.body?.notifyWebhookUrl);
  if (notifyWebhookResult.error) {
    return res.status(400).json({ error: notifyWebhookResult.error });
  }

  const db = getDb();
  const botId = uuidv4();

  db.prepare(`
    INSERT INTO bots (
      id, user_id, business_name, description, tone, greeting_message,
      brand_color, logo_url, business_info, quick_replies, allowed_domains,
      notify_email, notify_email_enabled, notify_webhook_url, notify_webhook_secret
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    botId,
    req.user.id,
    businessName,
    description,
    tone,
    greetingMessage,
    brandColor,
    logoUrl,
    businessInfo,
    JSON.stringify(quickReplies),
    JSON.stringify(allowedDomains),
    notifyEmail,
    notifyEmailEnabled ? 1 : 0,
    notifyWebhookResult.value,
    randomBytes(32).toString('hex')
  );

  const created = db.prepare('SELECT * FROM bots WHERE id = ?').get(botId);
  return res.status(201).json({ bot: serializeBot(created), faqs: [] });
});

// Get single bot + FAQs
router.get('/:botId', (req, res) => {
  const row = getOwnedBot(req.params.botId, req.user.id);
  if (!row) return res.status(404).json({ error: 'Bot not found.' });

  const db = getDb();
  const faqs = db
    .prepare('SELECT * FROM faqs WHERE bot_id = ? ORDER BY sort_order ASC, created_at ASC')
    .all(row.id);

  return res.json({ bot: serializeBot(row), faqs });
});

// Update bot settings and business info
router.patch('/:botId', (req, res) => {
  const existing = getOwnedBot(req.params.botId, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Bot not found.' });

  const body = req.body || {};
  const businessName =
    body.businessName !== undefined
      ? String(body.businessName).trim().slice(0, 120)
      : existing.business_name;

  if (!businessName) {
    return res.status(400).json({ error: 'Business name cannot be empty.' });
  }

  const description =
    body.description !== undefined
      ? String(body.description).trim().slice(0, 500)
      : existing.description;

  const tone =
    body.tone !== undefined
      ? (VALID_TONES.has(body.tone) ? body.tone : existing.tone)
      : existing.tone;

  const greetingMessage =
    body.greetingMessage !== undefined
      ? String(body.greetingMessage).trim().slice(0, 300) || 'Hi! How can I help you today?'
      : existing.greeting_message;

  const brandColor =
    body.brandColor !== undefined
      ? (HEX_COLOR_RE.test(body.brandColor) ? body.brandColor : existing.brand_color)
      : existing.brand_color;

  const logoUrl =
    body.logoUrl !== undefined
      ? String(body.logoUrl).trim().slice(0, 2000)
      : existing.logo_url;

  const businessInfo =
    body.businessInfo !== undefined
      ? String(body.businessInfo).trim().slice(0, 15000)
      : existing.business_info;

  const quickReplies =
    body.quickReplies !== undefined
      ? JSON.stringify(sanitizeStringArray(body.quickReplies, 6, 80))
      : existing.quick_replies;

  const allowedDomains =
    body.allowedDomains !== undefined
      ? JSON.stringify(sanitizeStringArray(body.allowedDomains, 20, 200))
      : existing.allowed_domains;

  let notifyEmail = existing.notify_email || '';
  if (body.notifyEmail !== undefined) {
    const notifyEmailResult = validateNotifyEmail(body.notifyEmail);
    if (notifyEmailResult.error) {
      return res.status(400).json({ error: notifyEmailResult.error });
    }
    notifyEmail = notifyEmailResult.value;
  }

  const notifyEmailEnabled = parseBooleanSetting(
    body.notifyEmailEnabled,
    existing.notify_email_enabled === undefined ? true : Boolean(existing.notify_email_enabled)
  );
  if (notifyEmailEnabled === null) {
    return res.status(400).json({ error: 'notifyEmailEnabled must be true or false.' });
  }

  let notifyWebhookUrl = existing.notify_webhook_url || '';
  if (body.notifyWebhookUrl !== undefined) {
    const notifyWebhookResult = validateNotifyWebhookUrl(body.notifyWebhookUrl);
    if (notifyWebhookResult.error) {
      return res.status(400).json({ error: notifyWebhookResult.error });
    }
    notifyWebhookUrl = notifyWebhookResult.value;
  }

  const db = getDb();
  db.prepare(`
    UPDATE bots
    SET business_name = ?, description = ?, tone = ?, greeting_message = ?,
        brand_color = ?, logo_url = ?, business_info = ?, quick_replies = ?,
        allowed_domains = ?, notify_email = ?, notify_email_enabled = ?,
        notify_webhook_url = ?, updated_at = datetime('now')
    WHERE id = ? AND user_id = ?
  `).run(
    businessName,
    description,
    tone,
    greetingMessage,
    brandColor,
    logoUrl,
    businessInfo,
    quickReplies,
    allowedDomains,
    notifyEmail,
    notifyEmailEnabled ? 1 : 0,
    notifyWebhookUrl,
    existing.id,
    req.user.id
  );

  const updated = db.prepare('SELECT * FROM bots WHERE id = ?').get(existing.id);
  return res.json({ bot: serializeBot(updated) });
});

// Send a test notification through the bot's configured email and/or webhook
router.post('/:botId/notifications/test', async (req, res) => {
  const existing = getOwnedBot(req.params.botId, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Bot not found.' });

  const emailEnabled =
    existing.notify_email_enabled === undefined ? true : Boolean(existing.notify_email_enabled);
  const recipient = String(existing.notify_email || req.user.email || '').trim();
  const webhookUrl = String(existing.notify_webhook_url || '').trim();

  if (!emailEnabled && !webhookUrl) {
    return res.status(400).json({
      error: 'Enable lead emails or add a webhook URL before sending a test notification.',
    });
  }

  const results = await sendLeadNotifications({
    bot: {
      id: existing.id,
      businessName: existing.business_name,
      notifyEmail: recipient,
      notifyEmailEnabled: emailEnabled,
      notifyWebhookUrl: webhookUrl,
      notifyWebhookSecret: existing.notify_webhook_secret,
      ownerEmail: req.user.email,
    },
    lead: {
      id: 'test-lead',
      name: 'Test Visitor',
      email: 'visitor@example.com',
      message: 'This is a test lead notification from your Support Bot Builder dashboard.',
      conversationId: null,
      createdAt: new Date().toISOString(),
    },
    event: 'notification.test',
  });

  const ok = Object.values(results).every((result) => result?.ok || result?.skipped);
  return res.json({ ok, results });
});

// Regenerate the per-bot webhook signing secret (owner only)
router.post('/:botId/notifications/regenerate-secret', (req, res) => {
  const existing = getOwnedBot(req.params.botId, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Bot not found.' });

  const db = getDb();
  db.prepare(`
    UPDATE bots
    SET notify_webhook_secret = ?, updated_at = datetime('now')
    WHERE id = ? AND user_id = ?
  `).run(randomBytes(32).toString('hex'), existing.id, req.user.id);

  const updated = db.prepare('SELECT * FROM bots WHERE id = ?').get(existing.id);
  return res.json({ bot: serializeBot(updated) });
});

// Delete a bot
router.delete('/:botId', (req, res) => {
  const existing = getOwnedBot(req.params.botId, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Bot not found.' });

  const db = getDb();
  db.prepare('DELETE FROM bots WHERE id = ? AND user_id = ?').run(existing.id, req.user.id);
  return res.json({ deleted: true });
});

// Add FAQ item
router.post('/:botId/faqs', (req, res) => {
  const existing = getOwnedBot(req.params.botId, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Bot not found.' });

  const question = String(req.body?.question || '').trim().slice(0, 300);
  const answer = String(req.body?.answer || '').trim().slice(0, 2000);
  if (!question || !answer) {
    return res.status(400).json({ error: 'Both question and answer are required.' });
  }
  const keywords = normalizeFaqKeywords(req.body?.keywords);

  const db = getDb();
  const maxOrderRow = db
    .prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM faqs WHERE bot_id = ?')
    .get(existing.id);
  const faqId = uuidv4();

  db.prepare(`
    INSERT INTO faqs (id, bot_id, question, answer, keywords, sort_order)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(faqId, existing.id, question, answer, keywords, (maxOrderRow?.max_order ?? -1) + 1);

  const faq = db.prepare('SELECT * FROM faqs WHERE id = ?').get(faqId);
  return res.status(201).json({ faq });
});

// Update FAQ item
router.patch('/:botId/faqs/:faqId', (req, res) => {
  const existing = getOwnedBot(req.params.botId, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Bot not found.' });

  const db = getDb();
  const faq = db
    .prepare('SELECT * FROM faqs WHERE id = ? AND bot_id = ?')
    .get(req.params.faqId, existing.id);
  if (!faq) return res.status(404).json({ error: 'FAQ not found.' });

  const question =
    req.body?.question !== undefined
      ? String(req.body.question).trim().slice(0, 300)
      : faq.question;
  const answer =
    req.body?.answer !== undefined
      ? String(req.body.answer).trim().slice(0, 2000)
      : faq.answer;
  const keywords =
    req.body?.keywords !== undefined
      ? normalizeFaqKeywords(req.body.keywords)
      : faq.keywords;

  if (!question || !answer) {
    return res.status(400).json({ error: 'Question and answer cannot be empty.' });
  }

  db.prepare('UPDATE faqs SET question = ?, answer = ?, keywords = ? WHERE id = ?').run(
    question,
    answer,
    keywords,
    faq.id
  );
  const updated = db.prepare('SELECT * FROM faqs WHERE id = ?').get(faq.id);
  return res.json({ faq: updated });
});

// Delete FAQ item
router.delete('/:botId/faqs/:faqId', (req, res) => {
  const existing = getOwnedBot(req.params.botId, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Bot not found.' });

  const db = getDb();
  const result = db
    .prepare('DELETE FROM faqs WHERE id = ? AND bot_id = ?')
    .run(req.params.faqId, existing.id);

  if (result.changes === 0) {
    return res.status(404).json({ error: 'FAQ not found.' });
  }
  return res.json({ deleted: true });
});

// Stretch goal: Paste-a-URL knowledge import (fetches public webpage & extracts clean text)
router.post('/:botId/import-url', async (req, res) => {
  const existing = getOwnedBot(req.params.botId, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Bot not found.' });

  const rawUrl = String(req.body?.url || '').trim();
  let currentUrl;
  try {
    currentUrl = new URL(rawUrl);
  } catch {
    return res.status(400).json({ error: 'Please enter a valid http(s) URL.' });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), IMPORT_TIMEOUT_MS);

  try {
    let response;
    let redirectCount = 0;

    while (true) {
      // Re-validate protocol, hostname, and every resolved IP on each hop.
      const hopError = await validatePublicHttpUrl(currentUrl);
      if (hopError) {
        return res.status(400).json({ error: hopError });
      }

      response = await fetch(currentUrl.toString(), {
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'User-Agent': 'SupportBotBuilder-Importer/1.0' },
      });

      if (REDIRECT_STATUSES.has(response.status)) {
        const location = response.headers.get('location');
        await response.body?.cancel().catch(() => {});
        if (!location) {
          return res.status(400).json({ error: 'Redirect response was missing a Location header.' });
        }
        if (redirectCount >= IMPORT_MAX_REDIRECTS) {
          return res.status(400).json({ error: 'Too many redirects (max 3).' });
        }
        try {
          currentUrl = new URL(location, currentUrl);
        } catch {
          return res.status(400).json({ error: 'Redirected to an invalid URL.' });
        }
        redirectCount += 1;
        continue;
      }
      break;
    }

    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      return res.status(400).json({ error: `Website returned HTTP ${response.status}.` });
    }

    const contentType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!contentType.startsWith('text/')) {
      await response.body?.cancel().catch(() => {});
      return res.status(400).json({ error: 'Only text-based pages can be imported.' });
    }

    const html = await readResponseTextLimited(response, IMPORT_MAX_BYTES);
    const extracted = stripHtmlToText(html).slice(0, 6000);
    if (!extracted) {
      return res.status(400).json({ error: 'No readable text found at that URL.' });
    }

    return res.json({ text: extracted, sourceUrl: currentUrl.toString() });
  } catch (err) {
    return res.status(502).json({
      error: err?.name === 'AbortError' ? 'Timed out fetching URL.' : 'Failed to fetch URL content.',
    });
  } finally {
    clearTimeout(timeout);
  }
});

// List conversations for a bot
router.get('/:botId/conversations', (req, res) => {
  const existing = getOwnedBot(req.params.botId, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Bot not found.' });

  const db = getDb();
  const conversations = db.prepare(`
    SELECT
      c.id,
      c.visitor_session_id,
      c.visitor_origin,
      c.created_at,
      c.updated_at,
      (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count,
      (SELECT COALESCE(SUM(m.is_unanswered), 0) FROM messages m WHERE m.conversation_id = c.id) AS unanswered_count,
      (SELECT m.content FROM messages m WHERE m.conversation_id = c.id AND m.role = 'user' ORDER BY m.created_at ASC LIMIT 1) AS first_question
    FROM conversations c
    WHERE c.bot_id = ?
    ORDER BY c.updated_at DESC
    LIMIT 100
  `).all(existing.id);

  return res.json({ conversations });
});

// Get single conversation transcript
router.get('/:botId/conversations/:conversationId', (req, res) => {
  const existing = getOwnedBot(req.params.botId, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Bot not found.' });

  const db = getDb();
  const conversation = db
    .prepare('SELECT * FROM conversations WHERE id = ? AND bot_id = ?')
    .get(req.params.conversationId, existing.id);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });

  const messages = db
    .prepare('SELECT id, role, content, is_unanswered, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at ASC')
    .all(conversation.id);

  return res.json({ conversation, messages });
});

// List leads ("Talk to a human" submissions)
router.get('/:botId/leads', (req, res) => {
  const existing = getOwnedBot(req.params.botId, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Bot not found.' });

  const db = getDb();
  const leads = db
    .prepare('SELECT * FROM leads WHERE bot_id = ? ORDER BY created_at DESC LIMIT 100')
    .all(existing.id);

  return res.json({ leads });
});

// List unresolved unanswered customer questions grouped by similarity
router.get('/:botId/unanswered', (req, res) => {
  const existing = getOwnedBot(req.params.botId, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Bot not found.' });

  const db = getDb();
  const rows = db.prepare(`
    SELECT
      m.id AS message_id,
      m.conversation_id,
      m.created_at,
      (
        SELECT u.content
        FROM messages u
        WHERE u.conversation_id = m.conversation_id
          AND u.role = 'user'
          AND u.created_at <= m.created_at
        ORDER BY u.created_at DESC, u.rowid DESC
        LIMIT 1
      ) AS question
    FROM messages m
    JOIN conversations c ON c.id = m.conversation_id
    WHERE c.bot_id = ?
      AND m.role = 'assistant'
      AND m.is_unanswered = 1
      AND m.resolved_at IS NULL
    ORDER BY m.created_at DESC
    LIMIT 200
  `).all(existing.id);

  const groups = [];
  for (const row of rows) {
    const questionText = String(row.question || '').trim();
    if (!questionText) continue;

    const match = groups.find((g) => areQuestionsSimilar(g.question, questionText));
    if (match) {
      match.askCount += 1;
      match.messageIds.push(row.message_id);
    } else {
      groups.push({
        id: row.message_id,
        conversationId: row.conversation_id,
        question: questionText,
        createdAt: row.created_at,
        askCount: 1,
        messageIds: [row.message_id],
      });
    }
  }

  return res.json({ items: groups });
});

// Resolve an unanswered question by saving an FAQ answer and marking the message(s) resolved
router.post('/:botId/unanswered/:messageId/resolve', (req, res) => {
  const existing = getOwnedBot(req.params.botId, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Bot not found.' });

  const question = String(req.body?.question || '').trim().slice(0, 300);
  const answer = String(req.body?.answer || '').trim().slice(0, 2000);
  if (!question || !answer) {
    return res.status(400).json({ error: 'Both question and answer are required.' });
  }

  const db = getDb();
  const target = db.prepare(`
    SELECT m.id
    FROM messages m
    JOIN conversations c ON c.id = m.conversation_id
    WHERE m.id = ? AND c.bot_id = ? AND m.is_unanswered = 1
  `).get(req.params.messageId, existing.id);

  if (!target) {
    return res.status(404).json({ error: 'Unanswered question not found.' });
  }

  const rawIds = Array.isArray(req.body?.messageIds) ? req.body.messageIds : [target.id];
  const idsToResolve = [...new Set([target.id, ...rawIds.map((id) => String(id || '').trim()).filter(Boolean)])];

  const resolveTx = db.transaction(() => {
    const maxOrderRow = db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM faqs WHERE bot_id = ?')
      .get(existing.id);
    const faqId = uuidv4();

    db.prepare(`
      INSERT INTO faqs (id, bot_id, question, answer, sort_order)
      VALUES (?, ?, ?, ?, ?)
    `).run(faqId, existing.id, question, answer, (maxOrderRow?.max_order ?? -1) + 1);

    const markResolved = db.prepare(`
      UPDATE messages
      SET resolved_at = datetime('now')
      WHERE id = ?
        AND conversation_id IN (SELECT id FROM conversations WHERE bot_id = ?)
    `);
    for (const msgId of idsToResolve) {
      markResolved.run(msgId, existing.id);
    }

    return db.prepare('SELECT * FROM faqs WHERE id = ?').get(faqId);
  });

  const faq = resolveTx();
  return res.status(201).json({ resolved: true, faq });
});

// Basic analytics: total conversations, messages per day, unanswered-question count, leads count
router.get('/:botId/analytics', (req, res) => {
  const existing = getOwnedBot(req.params.botId, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Bot not found.' });

  const db = getDb();

  const summary = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM conversations WHERE bot_id = ?) AS totalConversations,
      (SELECT COUNT(*) FROM messages m
        JOIN conversations c ON c.id = m.conversation_id
        WHERE c.bot_id = ?) AS totalMessages,
      (SELECT COUNT(*) FROM messages m
        JOIN conversations c ON c.id = m.conversation_id
        WHERE c.bot_id = ? AND m.is_unanswered = 1) AS unansweredCount,
      (SELECT COUNT(*) FROM leads WHERE bot_id = ?) AS leadsCount
  `).get(existing.id, existing.id, existing.id, existing.id);

  const rawDaily = db.prepare(`
    SELECT
      substr(m.created_at, 1, 10) AS day,
      COUNT(*) AS count
    FROM messages m
    JOIN conversations c ON c.id = m.conversation_id
    WHERE c.bot_id = ?
      AND datetime(m.created_at) >= datetime('now', '-13 days', 'start of day')
    GROUP BY substr(m.created_at, 1, 10)
    ORDER BY day ASC
  `).all(existing.id);

  const countByDay = new Map(rawDaily.map((r) => [r.day, r.count]));
  const messagesPerDay = [];
  const today = new Date();
  for (let offset = 13; offset >= 0; offset--) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - offset));
    const isoDay = d.toISOString().slice(0, 10);
    messagesPerDay.push({
      date: isoDay,
      count: countByDay.get(isoDay) || 0,
    });
  }

  const rawTopTopics = db.prepare(`
    SELECT
      m.intent AS topic,
      COUNT(*) AS count,
      f.question AS faq_question
    FROM messages m
    JOIN conversations c ON c.id = m.conversation_id
    LEFT JOIN faqs f ON f.id = m.intent AND f.bot_id = c.bot_id
    WHERE c.bot_id = ?
      AND m.role = 'user'
      AND m.intent IS NOT NULL
      AND m.intent != ''
    GROUP BY m.intent, f.question
    ORDER BY count DESC, m.intent ASC
    LIMIT 10
  `).all(existing.id);

  const topicLabels = {
    greeting: 'Greeting',
    thanks_goodbye: 'Thanks / goodbye',
    human_request: 'Talk to a human',
    off_topic: 'Off-topic',
    prompt_injection: 'Prompt injection attempt',
    abusive: 'Abusive / frustrated',
    faq: 'FAQ (unmatched)',
  };
  const topTopics = rawTopTopics.map((row) => ({
    topic: row.topic,
    label:
      row.faq_question ||
      topicLabels[row.topic] ||
      String(row.topic).replace(/_/g, ' ').replace(/^\w/, (letter) => letter.toUpperCase()),
    count: row.count,
  }));

  return res.json({
    totalConversations: summary.totalConversations || 0,
    totalMessages: summary.totalMessages || 0,
    unansweredCount: summary.unansweredCount || 0,
    leadsCount: summary.leadsCount || 0,
    messagesPerDay,
    topTopics,
  });
});

export default router;
