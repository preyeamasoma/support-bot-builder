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
  keyGenerator: (req) => `bot:${req.params.botId || 'unknown'}`,
  message: {
    error: 'This assistant is receiving high traffic right now. Please try again shortly.',
  },
});
