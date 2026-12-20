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
 * Checks Origin against the bot's configured `allowed_domains` plus the
 * dashboard's own `CLIENT_ORIGIN` (so the embedded live preview always works).
 */
export function botCorsMiddleware(req, res, next) {
  const { botId } = req.params;
  const origin = req.headers.origin;

  // Non-browser clients (curl, healthchecks, server-to-server) have no Origin header
  if (!origin) {
    return next();
  }

  if (!botId) {
    return res.status(400).json({ error: 'Bot ID is required.' });
  }

  const db = getDb();
  const bot = db.prepare('SELECT id, allowed_domains FROM bots WHERE id = ?').get(botId);
  if (!bot) {
    return res.status(404).json({ error: 'Bot not found.' });
  }

  const botDomains = safeJsonParse(bot.allowed_domains, []);
  const allowedList = [...new Set([...config.clientOrigins, ...botDomains])];

  const isAllowed = allowedList.some((entry) => normalizeOriginMatch(origin, entry));

  if (!isAllowed) {
    if (req.method === 'OPTIONS') {
      return res.status(403).end();
    }
    return res.status(403).json({
      error: `Origin "${origin}" is not in this bot's allowed domains list.`,
    });
  }

  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  return next();
}
