import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'support-bot-test-'));

// Deterministic, offline test configuration. These are set before any app
// module (and therefore server/config.js) is imported. Existing env vars take
// precedence over any local .env file loaded by dotenv.
process.env.NODE_ENV = 'test';
process.env.DEMO_MODE = 'false';
process.env.ALLOW_DEMO_SEED = 'false';
process.env.AI_PROVIDER = 'mock';
process.env.DATABASE_PATH = path.join(tempDir, 'test.db');
process.env.JWT_SECRET = 'test-only-jwt-secret-0123456789abcdef0123456789';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
process.env.CHAT_RATE_LIMIT_PER_IP = '1000';
process.env.CHAT_RATE_LIMIT_PER_BOT = '1000';
process.env.CHAT_DAILY_CAP_PER_SESSION = '1000';
process.env.CHAT_DAILY_CAP_PER_BOT = '10000';
process.env.RATE_LIMIT_WINDOW_MS = '60000';
process.env.AUTH_RATE_LIMIT_MAX = '1000';
process.env.AUTH_RATE_LIMIT_WINDOW_MS = '900000';

process.on('exit', () => {
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch {
    // Best-effort cleanup; SQLite files may still be locked on Windows.
  }
});
