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

const nodeEnv = process.env.NODE_ENV || 'development';
const DEV_JWT_SECRET_FALLBACK = 'dev-only-secret-change-in-production';
const ENV_EXAMPLE_JWT_SECRET_PLACEHOLDER = 'change-this-to-a-long-random-secret-in-production';
const configuredJwtSecret = process.env.JWT_SECRET || '';

if (nodeEnv === 'production') {
  if (!configuredJwtSecret) {
    throw new Error('JWT_SECRET is required when NODE_ENV=production.');
  }
  if (configuredJwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters when NODE_ENV=production.');
  }
  if (
    configuredJwtSecret === DEV_JWT_SECRET_FALLBACK ||
    configuredJwtSecret === ENV_EXAMPLE_JWT_SECRET_PLACEHOLDER
  ) {
    throw new Error(
      'JWT_SECRET must not be the development fallback or the .env.example placeholder in production.'
    );
  }
}

const clientOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const demoMode = process.env.DEMO_MODE === 'true';
const DEFAULT_CHAT_DAILY_CAP_PER_SESSION = 100;
const DEFAULT_CHAT_DAILY_CAP_PER_BOT = 2000;
const DEMO_CHAT_DAILY_CAP_PER_SESSION = 30;
const DEMO_CHAT_DAILY_CAP_PER_BOT = 500;
const configuredChatDailyCapPerSession =
  Number(process.env.CHAT_DAILY_CAP_PER_SESSION) || DEFAULT_CHAT_DAILY_CAP_PER_SESSION;
const configuredChatDailyCapPerBot =
  Number(process.env.CHAT_DAILY_CAP_PER_BOT) || DEFAULT_CHAT_DAILY_CAP_PER_BOT;

export const config = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv,
  demoMode,
  // Dev fallback is only reachable outside production (production throws above).
  jwtSecret: configuredJwtSecret || DEV_JWT_SECRET_FALLBACK,
  databasePath,
  aiProvider: (process.env.AI_PROVIDER || 'openai').toLowerCase(),
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
  anthropicModel: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  // Check OpenAI's docs for the current model name before changing this default.
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  maxTokens: demoMode ? 200 : 600,
  clientOrigins,
  publicServerUrl: (process.env.PUBLIC_SERVER_URL || `http://localhost:${Number(process.env.PORT) || 4000}`).replace(/\/$/, ''),
  // SMTP lead notifications. Email sending falls back to console logging when
  // SMTP_HOST or MAIL_FROM is missing.
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  mailFrom: process.env.MAIL_FROM || '',
  chatRateLimitPerIp: Number(process.env.CHAT_RATE_LIMIT_PER_IP) || 30,
  chatRateLimitPerBot: Number(process.env.CHAT_RATE_LIMIT_PER_BOT) || 200,
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60_000,
  // Demo mode caps daily usage tightly even if env vars are set higher.
  chatDailyCapPerSession: demoMode
    ? Math.min(configuredChatDailyCapPerSession, DEMO_CHAT_DAILY_CAP_PER_SESSION)
    : configuredChatDailyCapPerSession,
  chatDailyCapPerBot: demoMode
    ? Math.min(configuredChatDailyCapPerBot, DEMO_CHAT_DAILY_CAP_PER_BOT)
    : configuredChatDailyCapPerBot,
  // Allowed attempts per window per IP; the next attempt (15th by default) gets the 429.
  authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX) || 14,
  authRateLimitWindowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 15 * 60_000,
};
