import { buildConversationUrl, sendLeadEmailNotification } from './email.js';
import { buildWebhookPayload, deliverWebhook } from './webhook.js';

const pending = new Set();

/**
 * Sends lead notifications and resolves with per-channel results. Both
 * channels are attempted in parallel and never throw.
 */
export async function sendLeadNotifications({
  bot,
  lead,
  conversationUrl = buildConversationUrl({
    botId: bot?.id,
    conversationId: lead?.conversationId ?? null,
  }),
  event = 'lead.created',
}) {
  const results = {
    email: { ok: false, skipped: true, error: 'Email notifications are turned off.' },
    webhook: { ok: false, skipped: true, error: 'No webhook URL is configured.' },
  };
  const tasks = [];

  const emailEnabled = bot?.notifyEmailEnabled !== false;
  const recipient = String(bot?.notifyEmail || bot?.ownerEmail || '').trim();
  if (emailEnabled && recipient) {
    tasks.push(
      sendLeadEmailNotification({
        bot: { id: bot.id, businessName: bot.businessName },
        lead,
        conversationUrl,
        to: recipient,
      }).then((result) => {
        results.email = result;
      })
    );
  } else if (emailEnabled) {
    results.email = { ok: false, skipped: true, error: 'No notification email address is configured.' };
  }

  if (bot?.notifyWebhookUrl) {
    const payload = buildWebhookPayload({
      event,
      botId: bot.id,
      lead,
      conversationUrl,
    });
    tasks.push(
      deliverWebhook({
        url: bot.notifyWebhookUrl,
        secret: bot.notifyWebhookSecret,
        payload,
      }).then((result) => {
        results.webhook = result;
      })
    );
  }

  await Promise.allSettled(tasks);
  return results;
}

/**
 * Fire-and-forget wrapper used by the public lead route so slow SMTP servers
 * or webhook endpoints never delay the visitor's 201 response. Tracks active
 * work so tests can wait for completion with flushPendingNotifications().
 */
export function scheduleLeadNotifications(input) {
  let tracked;
  tracked = sendLeadNotifications(input)
    .catch((err) => {
      console.error('[Lead Notification] Unexpected dispatch failure:', err?.message || err);
      return null;
    })
    .finally(() => {
      pending.delete(tracked);
    });
  pending.add(tracked);
  return tracked;
}

export async function flushPendingNotifications() {
  while (pending.size > 0) {
    await Promise.allSettled([...pending]);
  }
}
