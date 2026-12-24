import nodemailer from 'nodemailer';
import { config } from '../config.js';

let transportFactory = null;

/**
 * Test hook: replace nodemailer.createTransport so tests can assert the
 * message without opening a network connection. Pass null to restore.
 */
export function setMailTransportFactoryForTests(factory) {
  transportFactory = factory;
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHeaderText(value, maxLength = 200) {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u0000-\u001f\u007f]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function getDashboardBaseUrl() {
  return (config.clientOrigins[0] || 'http://localhost:5173').replace(/\/$/, '');
}

export function buildConversationUrl({ botId, conversationId = null }) {
  const url = new URL('/dashboard', `${getDashboardBaseUrl()}/`);
  url.searchParams.set('bot', String(botId || ''));
  url.searchParams.set('tab', 'conversations');
  if (conversationId) {
    url.searchParams.set('conversation', String(conversationId));
  }
  return url.toString();
}

export function buildLeadEmail({ bot, lead, conversationUrl }) {
  const businessName = String(bot?.businessName || 'Support Bot').trim() || 'Support Bot';
  const visitorName = String(lead?.name || '').trim();
  const visitorEmail = String(lead?.email || '').trim();
  const visitorMessage = String(lead?.message || '').trim();
  const messageText = visitorMessage || '(no message provided)';

  const subject = sanitizeHeaderText(`New lead for ${businessName}: ${visitorName || visitorEmail}`);

  const text = [
    `New lead for ${businessName}`,
    '',
    `Name: ${visitorName}`,
    `Email: ${visitorEmail}`,
    '',
    'Message:',
    messageText,
    '',
    'View the conversation in your dashboard:',
    conversationUrl,
  ].join('\n');

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <div style="max-width:560px;margin:0 auto;padding:24px;">
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:24px;">
        <p style="margin:0 0 4px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.04em;color:#64748b;">New lead notification</p>
        <h1 style="margin:0 0 20px;font-size:20px;line-height:1.3;color:#0f172a;">${escapeHtml(businessName)}</h1>
        <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin-bottom:16px;">
          <tr>
            <td style="padding:6px 0;font-size:13px;color:#64748b;width:80px;">Name</td>
            <td style="padding:6px 0;font-size:14px;color:#0f172a;">${escapeHtml(visitorName)}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;font-size:13px;color:#64748b;width:80px;">Email</td>
            <td style="padding:6px 0;font-size:14px;color:#0f172a;">${escapeHtml(visitorEmail)}</td>
          </tr>
        </table>
        <div style="padding:14px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
          <p style="margin:0 0 6px;font-size:13px;font-weight:600;color:#475569;">Message</p>
          <p style="margin:0;font-size:14px;line-height:1.5;color:#0f172a;white-space:pre-wrap;">${escapeHtml(messageText)}</p>
        </div>
        <p style="margin:22px 0 0;">
          <a href="${escapeHtml(conversationUrl)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 16px;border-radius:8px;">Open conversation in dashboard</a>
        </p>
        <p style="margin:14px 0 0;font-size:12px;line-height:1.5;color:#64748b;word-break:break-all;">${escapeHtml(conversationUrl)}</p>
      </div>
    </div>
  </body>
</html>`;

  return { subject, text, html };
}

export function isSmtpConfigured() {
  return Boolean(config.smtpHost && config.mailFrom);
}

function createTransport() {
  if (transportFactory) return transportFactory();
  return nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpPort === 465,
    auth: config.smtpUser ? { user: config.smtpUser, pass: config.smtpPass } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

/**
 * Sends the lead email through SMTP when configured, otherwise logs the
 * notification to the server console. Never throws so lead capture keeps
 * working when mail delivery fails.
 */
export async function sendLeadEmailNotification({ bot, lead, conversationUrl, to }) {
  const recipient = String(to || '').trim();
  if (!recipient) {
    console.warn('[Lead Notification] No notification email address is configured; skipping email.');
    return { ok: false, skipped: true, error: 'No notification email address is configured.' };
  }

  const { subject, text, html } = buildLeadEmail({ bot, lead, conversationUrl });

  if (!isSmtpConfigured()) {
    console.log(
      `[Lead Notification] SMTP is not configured; logging email instead.\nTo: ${recipient}\nSubject: ${subject}\n\n${text}`
    );
    return { ok: true, mode: 'console' };
  }

  try {
    const transport = createTransport();
    await transport.sendMail({
      from: config.mailFrom,
      to: recipient,
      subject,
      text,
      html,
    });
    return { ok: true, mode: 'smtp' };
  } catch (err) {
    console.error('[Lead Notification] Failed to send lead email:', err?.message || err);
    return { ok: false, error: err?.message || 'Failed to send lead email.' };
  }
}
