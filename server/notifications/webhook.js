import crypto from 'node:crypto';
import { URL_FETCH_TIMEOUT_MS, validatePublicHttpUrl } from '../lib/urlSafety.js';

export const WEBHOOK_SIGNATURE_HEADER = 'X-SupportBot-Signature';
export const WEBHOOK_EVENT_HEADER = 'X-SupportBot-Event';
export const WEBHOOK_MAX_ATTEMPTS = 2;

export function signWebhookPayload(secret, rawBody) {
  const digest = crypto
    .createHmac('sha256', String(secret || ''))
    .update(String(rawBody || ''), 'utf8')
    .digest('hex');
  return `sha256=${digest}`;
}

export function buildWebhookPayload({
  event = 'lead.created',
  botId,
  lead,
  conversationUrl = '',
  createdAt = null,
}) {
  return {
    event,
    bot_id: botId,
    lead: {
      id: lead?.id ?? null,
      name: lead?.name ?? '',
      email: lead?.email ?? '',
      message: lead?.message ?? '',
      conversation_id: lead?.conversationId ?? lead?.conversation_id ?? null,
    },
    conversation_url: conversationUrl,
    created_at: createdAt || new Date().toISOString(),
  };
}

/**
 * POSTs a signed JSON webhook with SSRF validation and a 10s timeout per
 * attempt. Redirects are never followed, and a failed attempt is retried once.
 * Never throws so lead capture is unaffected by endpoint failures.
 */
export async function deliverWebhook({
  url,
  secret,
  payload,
  fetchImpl = globalThis.fetch,
  timeoutMs = URL_FETCH_TIMEOUT_MS,
}) {
  if (!url) {
    return { ok: false, skipped: true, error: 'No webhook URL is configured.' };
  }
  if (!secret) {
    return { ok: false, skipped: true, error: 'No webhook signing secret is configured.' };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    return { ok: false, error: 'Webhook URL must be a valid http(s) URL.' };
  }

  const rawBody = JSON.stringify(payload);
  const signature = signWebhookPayload(secret, rawBody);
  let lastError = 'Webhook delivery failed.';

  for (let attempt = 1; attempt <= WEBHOOK_MAX_ATTEMPTS; attempt += 1) {
    const validationError = await validatePublicHttpUrl(parsedUrl);
    if (validationError) {
      console.warn(`[Lead Notification] Webhook blocked: ${validationError}`);
      return { ok: false, error: validationError, blocked: true, attempts: attempt };
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(parsedUrl.toString(), {
        method: 'POST',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'SupportBotBuilder-Webhook/1.0',
          [WEBHOOK_EVENT_HEADER]: String(payload?.event || 'lead.created'),
          [WEBHOOK_SIGNATURE_HEADER]: signature,
        },
        body: rawBody,
      });

      await Promise.resolve(response.body?.cancel?.()).catch(() => {});

      if (response.status >= 200 && response.status < 300) {
        return { ok: true, status: response.status, attempts: attempt };
      }
      if (response.status >= 300 && response.status < 400) {
        lastError = `Webhook endpoint returned redirect HTTP ${response.status}; redirects are not followed.`;
      } else {
        lastError = `Webhook endpoint returned HTTP ${response.status}.`;
      }
    } catch (err) {
      if (err?.name === 'AbortError' || controller.signal.aborted) {
        lastError = `Webhook timed out after ${timeoutMs} ms.`;
      } else {
        lastError = `Webhook request failed: ${err?.message || 'network error'}`;
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  console.warn(`[Lead Notification] ${lastError}`);
  return { ok: false, error: lastError, attempts: WEBHOOK_MAX_ATTEMPTS };
}
