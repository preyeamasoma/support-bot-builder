import { config } from '../config.js';
import { getDb, safeJsonParse } from '../db/index.js';

function normalizeOriginMatch(requestOrigin, allowedEntry) {
  const entry = String(allowedEntry || '').trim().toLowerCase();
  if (!entry) return false;
  if (entry === '*') return true;

  let reqUrl;
  try {
    reqUrl = new URL(requestOrigin);
  } catch {
    return false;
  }

  const reqOriginLower = reqUrl.origin.toLowerCase();
  const reqHostLower = reqUrl.hostname.toLowerCase();

  // Exact origin match (e.g. "https://example.com" or "http://localhost:5173")
  if (entry.startsWith('http://') || entry.startsWith('https://')) {
    return reqOriginLower === entry.replace(/\/$/, '');
  }

  // Wildcard subdomain match (e.g. "*.example.com")
  if (entry.startsWith('*.')) {
    const baseDomain = entry.slice(2);
    return reqHostLower === baseDomain || reqHostLower.endsWith(`.${baseDomain}`);
  }

  // Hostname-only match (e.g. "example.com" or "localhost")
  return reqHostLower === entry || reqUrl.host.toLowerCase() === entry;
}

/**
 * Per-bot CORS middleware.
 * Checks Origin (or Referer when Origin is absent) against the bot's configured
 * `allowed_domains` plus the dashboard's own `CLIENT_ORIGIN` (so the embedded
 * live preview always works). This is a browser-side deterrent only: Origin can
 * be spoofed by non-browser clients, so daily caps and rate limits are the real
 * abuse protection. Requests with no Origin/Referer are rejected whenever the
 * bot has allowed domains configured.
 */
export function botCorsMiddleware(req, res, next) {
  const { botId } = req.params;
  const origin = req.headers.origin;

  if (!botId) {
    return res.status(400).json({ error: 'Bot ID is required.' });
  }

  const db = getDb();
  const bot = db.prepare('SELECT id, allowed_domains FROM bots WHERE id = ?').get(botId);
  if (!bot) {
    return res.status(404).json({ error: 'Bot not found.' });
  }

  const botDomains = safeJsonParse(bot.allowed_domains, []);
  const hasConfiguredBotDomains = botDomains.length > 0;

  // Fall back to the Referer's origin when a browser request has no Origin.
  let requestOrigin = origin;
  const referer = req.headers.referer;
  if (!requestOrigin && referer) {
    try {
      requestOrigin = new URL(referer).origin;
    } catch {
      requestOrigin = '';
    }
  }

  // Non-browser clients without Origin/Referer are only allowed when the bot
  // has no allowed domains configured.
  if (!requestOrigin) {
    if (hasConfiguredBotDomains) {
      return res.status(403).json({
        error: 'Origin or Referer header is required for this bot.',
      });
    }
    return next();
  }

  const allowedList = [...new Set([...config.clientOrigins, ...botDomains])];
  const isAllowed = allowedList.some((entry) => normalizeOriginMatch(requestOrigin, entry));

  if (!isAllowed) {
    if (req.method === 'OPTIONS') {
      return res.status(403).end();
    }
    return res.status(403).json({
      error: `Origin "${requestOrigin}" is not in this bot's allowed domains list.`,
    });
  }

  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  return next();
}
