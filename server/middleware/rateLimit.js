import rateLimit from 'express-rate-limit';
import { config } from '../config.js';

export const chatIpRateLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.chatRateLimitPerIp,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many messages from your IP address. Please wait a moment and try again.',
  },
});

export const chatBotRateLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.chatRateLimitPerBot,
  standardHeaders: true,
  legacyHeaders: false,
  // Key by bot AND IP so one abusive visitor cannot lock out real visitors.
  keyGenerator: (req) => `bot:${req.params.botId || 'unknown'}:ip:${req.ip}`,
  message: {
    error: 'This assistant is receiving high traffic right now. Please try again shortly.',
  },
});

// In-memory daily message counters, reset on UTC day rollover.
const dailyCounters = {
  day: '',
  perSession: new Map(),
  perBot: new Map(),
};

function getDailyCounters() {
  const today = new Date().toISOString().slice(0, 10);
  if (dailyCounters.day !== today) {
    dailyCounters.day = today;
    dailyCounters.perSession.clear();
    dailyCounters.perBot.clear();
  }
  return dailyCounters;
}

/**
 * Daily message caps per visitor session and per bot. Complements the per-IP
 * rate limits by bounding total daily AI usage even under distributed abuse.
 */
export const chatDailyCapLimiter = (req, res, next) => {
  const botId = req.params.botId;
  const sessionId = String(req.body?.sessionId || '').trim().slice(0, 120);
  if (!botId || !sessionId) {
    return next();
  }

  const counters = getDailyCounters();
  const sessionKey = `${botId}:${sessionId}`;
  const sessionCount = counters.perSession.get(sessionKey) || 0;
  const botCount = counters.perBot.get(botId) || 0;

  if (sessionCount >= config.chatDailyCapPerSession) {
    return res.status(429).json({
      error: 'You have reached the daily message limit for this chat. Please come back tomorrow or click "Talk to a human" to reach the team.',
    });
  }
  if (botCount >= config.chatDailyCapPerBot) {
    return res.status(429).json({
      error: 'This assistant has reached its daily message limit. Please try again tomorrow.',
    });
  }

  counters.perSession.set(sessionKey, sessionCount + 1);
  counters.perBot.set(botId, botCount + 1);
  return next();
};

// Limit login/register attempts per IP to slow down credential brute force.
export const authRateLimiter = rateLimit({
  windowMs: config.authRateLimitWindowMs,
  max: config.authRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many attempts from this IP address. Please try again later.',
  },
});
