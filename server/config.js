import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

// Load root .env first, then allow server/.env to override if present.
dotenv.config({ path: path.join(rootDir, '.env') });
dotenv.config({ path: path.join(__dirname, '.env'), override: true });

const rawDbPath = process.env.DATABASE_PATH || './data/support-bot.db';
const databasePath = path.isAbsolute(rawDbPath)
  ? rawDbPath
  : path.resolve(__dirname, rawDbPath);

const clientOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export const config = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-in-production',
  databasePath,
  aiProvider: (process.env.AI_PROVIDER || 'openai').toLowerCase(),
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
  anthropicModel: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  clientOrigins,
  publicServerUrl: (process.env.PUBLIC_SERVER_URL || `http://localhost:${Number(process.env.PORT) || 4000}`).replace(/\/$/, ''),
  chatRateLimitPerIp: Number(process.env.CHAT_RATE_LIMIT_PER_IP) || 30,
  chatRateLimitPerBot: Number(process.env.CHAT_RATE_LIMIT_PER_BOT) || 200,
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60_000,
  chatDailyCapPerSession: Number(process.env.CHAT_DAILY_CAP_PER_SESSION) || 100,
  chatDailyCapPerBot: Number(process.env.CHAT_DAILY_CAP_PER_BOT) || 2000,
  authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX) || 10,
  authRateLimitWindowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 15 * 60_000,
};
