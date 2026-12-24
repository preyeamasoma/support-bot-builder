import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb, serializeBot } from '../db/index.js';
import { getAIProvider } from '../ai/provider.js';
import { buildSystemPrompt, sanitizeMessages, UNANSWERED_MARKER } from '../ai/promptBuilder.js';
import { botCorsMiddleware } from '../middleware/botCors.js';
import { chatBotRateLimiter, chatIpRateLimiter, chatDailyCapLimiter } from '../middleware/rateLimit.js';
import { buildConversationUrl, sendLeadEmailNotification } from '../notifications/email.js';
import { buildWebhookPayload, deliverWebhook } from '../notifications/webhook.js';

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_MESSAGE_LENGTH = 1500;
const MAX_HISTORY_MESSAGES = 20;

function sendSse(res, payload) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

// Handle CORS preflight cleanly on public widget & chat routes
router.options('/widget/:botId/config', botCorsMiddleware);
router.options('/widget/:botId/leads', botCorsMiddleware);
router.options('/chat/:botId', botCorsMiddleware);
router.options('/chat/:botId/history', botCorsMiddleware);

/**
 * Public widget bootstrap configuration (branding, greeting, quick replies).
 * Does NOT expose private owner data or internal system prompts.
 */
router.get('/widget/:botId/config', botCorsMiddleware, (req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM bots WHERE id = ?').get(req.params.botId);
  if (!row) {
    return res.status(404).json({ error: 'Support bot not found.' });
  }

  const bot = serializeBot(row);
  return res.json({
    botId: bot.id,
    businessName: bot.businessName,
    description: bot.description,
    greetingMessage: bot.greetingMessage,
    brandColor: bot.brandColor,
    logoUrl: bot.logoUrl,
    quickReplies: bot.quickReplies,
  });
});

/**
 * Restore conversation transcript for a returning visitor session.
 */
router.get('/chat/:botId/history', botCorsMiddleware, (req, res) => {
  const sessionId = String(req.query.sessionId || '').trim().slice(0, 120);
  if (!sessionId) {
    return res.status(400).json({ error: 'sessionId query parameter is required.' });
  }

  const db = getDb();
  const conv = db
    .prepare('SELECT id FROM conversations WHERE bot_id = ? AND visitor_session_id = ?')
    .get(req.params.botId, sessionId);

  if (!conv) {
    return res.json({ conversationId: null, messages: [] });
  }

  const rows = db
    .prepare('SELECT id, role, content, created_at, is_unanswered FROM messages WHERE conversation_id = ? ORDER BY created_at ASC')
    .all(conv.id);

  const messages = rows.map(({ is_unanswered, ...row }) => ({
    ...row,
    unanswered: Boolean(is_unanswered),
  }));

  return res.json({ conversationId: conv.id, messages });
});

/**
 * Streaming SSE chat endpoint.
 * Enforces per-bot CORS, per-IP and per-bot rate limits, input validation,
 * grounded prompt construction, and prompt-injection hardening.
 */
router.post(
  '/chat/:botId',
  botCorsMiddleware,
  chatIpRateLimiter,
  chatBotRateLimiter,
  chatDailyCapLimiter,
  async (req, res) => {
    const botId = req.params.botId;
    const sessionId = String(req.body?.sessionId || '').trim().slice(0, 120);
    const userMessage = String(req.body?.message || '').trim();

    if (!sessionId) {
      return res.status(400).json({ error: 'sessionId is required.' });
    }
    if (!userMessage || userMessage.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        error: `Message must be between 1 and ${MAX_MESSAGE_LENGTH} characters.`,
      });
    }

    const db = getDb();
    const botRow = db.prepare('SELECT * FROM bots WHERE id = ?').get(botId);
    if (!botRow) {
      return res.status(404).json({ error: 'Support bot not found.' });
    }

    const bot = serializeBot(botRow);
    const faqs = db
      .prepare('SELECT question, answer FROM faqs WHERE bot_id = ? ORDER BY sort_order ASC')
      .all(bot.id);

    // Find or create visitor conversation session
    let conv = db
      .prepare('SELECT * FROM conversations WHERE bot_id = ? AND visitor_session_id = ?')
      .get(bot.id, sessionId);

    if (!conv) {
      const convId = uuidv4();
      const origin = String(req.headers.origin || '').slice(0, 255);
      db.prepare(`
        INSERT INTO conversations (id, bot_id, visitor_session_id, visitor_origin)
        VALUES (?, ?, ?, ?)
      `).run(convId, bot.id, sessionId, origin);
      conv = { id: convId };
    }

    // Persist visitor message
    const userMsgId = uuidv4();
    db.prepare(`
      INSERT INTO messages (id, conversation_id, role, content, is_unanswered)
      VALUES (?, ?, 'user', ?, 0)
    `).run(userMsgId, conv.id, userMessage);

    db.prepare("UPDATE conversations SET updated_at = datetime('now') WHERE id = ?").run(conv.id);

    // Fetch recent messages for context (capped to at most 20 messages)
    const recentRows = db
      .prepare('SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?')
      .all(conv.id, MAX_HISTORY_MESSAGES)
      .reverse();

    const sanitizedHistory = sanitizeMessages(recentRows, MAX_HISTORY_MESSAGES);
    const systemPrompt = buildSystemPrompt(bot, faqs, { query: userMessage });

    // Prepare SSE stream
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const abortController = new AbortController();
    req.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    // Tail buffer prevents leaking the internal [[UNANSWERED]] marker mid-stream
    const MARKER_LEN = UNANSWERED_MARKER.length;
    let tailBuffer = '';
    let fullRawResponse = '';

    try {
      const provider = getAIProvider();
      await provider.streamChat({
        systemPrompt,
        messages: sanitizedHistory,
        signal: abortController.signal,
        onToken(chunk) {
          fullRawResponse += chunk;
          tailBuffer += chunk;

          if (tailBuffer.length > MARKER_LEN) {
            const safeSlice = tailBuffer.slice(0, tailBuffer.length - MARKER_LEN);
            tailBuffer = tailBuffer.slice(tailBuffer.length - MARKER_LEN);
            if (safeSlice) {
              sendSse(res, { type: 'token', text: safeSlice });
            }
          }
        },
      });

      const isUnanswered = fullRawResponse.includes(UNANSWERED_MARKER);
      const cleanTail = tailBuffer.replaceAll(UNANSWERED_MARKER, '').trimEnd();
      if (cleanTail) {
        sendSse(res, { type: 'token', text: cleanTail });
      }

      const finalContent = fullRawResponse.replaceAll(UNANSWERED_MARKER, '').trim();
      const assistantMsgId = uuidv4();

      if (finalContent) {
        db.prepare(`
          INSERT INTO messages (id, conversation_id, role, content, is_unanswered)
          VALUES (?, ?, 'assistant', ?, ?)
        `).run(assistantMsgId, conv.id, finalContent, isUnanswered ? 1 : 0);

        db.prepare("UPDATE conversations SET updated_at = datetime('now') WHERE id = ?").run(conv.id);
      }

      sendSse(res, {
        type: 'done',
        conversationId: conv.id,
        messageId: assistantMsgId,
        unanswered: isUnanswered,
      });
      return res.end();
    } catch (err) {
      if (abortController.signal.aborted) {
        return res.end();
      }
      console.error('[Chat SSE Error]', err);
      sendSse(res, {
        type: 'error',
        error: 'Sorry, something went wrong. Please try again.',
      });
      return res.end();
    }
  }
);

/**
 * "Talk to a human" lead capture endpoint.
 */
router.post('/widget/:botId/leads', botCorsMiddleware, chatIpRateLimiter, async (req, res) => {
  const botId = req.params.botId;
  const name = String(req.body?.name || '').trim().slice(0, 120);
  const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 180);
  const message = String(req.body?.message || '').trim().slice(0, 1500);
  const sessionId = String(req.body?.sessionId || '').trim().slice(0, 120);

  if (!name) {
    return res.status(400).json({ error: 'Please enter your name.' });
  }
  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const db = getDb();
  const bot = db
    .prepare(`
      SELECT b.id, b.business_name, b.notify_email, b.notify_email_enabled,
             b.notify_webhook_url, b.notify_webhook_secret, u.email AS owner_email
      FROM bots b
      JOIN users u ON u.id = b.user_id
      WHERE b.id = ?
    `)
    .get(botId);
  if (!bot) {
    return res.status(404).json({ error: 'Support bot not found.' });
  }

  let conversationId = null;
  if (sessionId) {
    const conv = db
      .prepare('SELECT id FROM conversations WHERE bot_id = ? AND visitor_session_id = ?')
      .get(botId, sessionId);
    conversationId = conv?.id || null;
  }

  const leadId = uuidv4();
  db.prepare(`
    INSERT INTO leads (id, bot_id, conversation_id, name, email, message)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(leadId, botId, conversationId, name, email, message);

  const leadRow = db.prepare('SELECT * FROM leads WHERE id = ?').get(leadId);
  const conversationUrl = buildConversationUrl({ botId, conversationId });
  const emailEnabled =
    bot.notify_email_enabled === undefined ? true : Boolean(bot.notify_email_enabled);
  const emailLead = {
    id: leadRow.id,
    name: leadRow.name,
    email: leadRow.email,
    message: leadRow.message,
    conversationId: leadRow.conversation_id,
    createdAt: leadRow.created_at,
  };

  if (emailEnabled) {
    await sendLeadEmailNotification({
      bot: { id: bot.id, businessName: bot.business_name },
      lead: emailLead,
      conversationUrl,
      to: bot.notify_email || bot.owner_email,
    });
  }

  if (bot.notify_webhook_url) {
    await deliverWebhook({
      url: bot.notify_webhook_url,
      secret: bot.notify_webhook_secret,
      payload: buildWebhookPayload({
        event: 'lead.created',
        botId: bot.id,
        lead: emailLead,
        conversationUrl,
        createdAt: new Date().toISOString(),
      }),
    });
  }

  return res.status(201).json({
    ok: true,
    lead: { id: leadId, name, email },
  });
});

export default router;
