import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { config } from '../config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let dbInstance = null;

/**
 * Initialize and return the singleton SQLite database connection.
 * Kept behind a thin helper so migrating to Postgres later only requires
 * replacing these repository helpers with pg queries.
 */
export function getDb() {
  if (dbInstance) return dbInstance;

  const dbDir = path.dirname(config.databasePath);
  fs.mkdirSync(dbDir, { recursive: true });

  dbInstance = new Database(config.databasePath);
  dbInstance.pragma('journal_mode = WAL');
  dbInstance.pragma('foreign_keys = ON');

  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  dbInstance.exec(schemaSql);

  // Non-destructive migration for existing SQLite databases
  const msgColumns = dbInstance.prepare('PRAGMA table_info(messages)').all();
  if (!msgColumns.some((col) => col.name === 'resolved_at')) {
    dbInstance.exec('ALTER TABLE messages ADD COLUMN resolved_at TEXT');
  }

  ensureColumn(dbInstance, 'faqs', 'keywords', 'TEXT');
  ensureColumn(dbInstance, 'messages', 'intent', 'TEXT');
  ensureColumn(dbInstance, 'bots', 'notify_email', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(dbInstance, 'bots', 'notify_email_enabled', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn(dbInstance, 'bots', 'notify_webhook_url', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(dbInstance, 'bots', 'notify_webhook_secret', "TEXT NOT NULL DEFAULT ''");

  // Existing bots default their notification address to the owner's login email.
  dbInstance.exec(`
    UPDATE bots
    SET notify_email = COALESCE((SELECT email FROM users WHERE users.id = bots.user_id), '')
    WHERE notify_email IS NULL OR notify_email = ''
  `);

  // Every bot gets a webhook signing secret, including pre-existing rows.
  dbInstance.exec(`
    UPDATE bots
    SET notify_webhook_secret = lower(hex(randomblob(32)))
    WHERE notify_webhook_secret IS NULL OR notify_webhook_secret = ''
  `);

  return dbInstance;
}

function ensureColumn(db, table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((col) => col.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function safeJsonParse(raw, fallback) {
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function serializeBot(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    businessName: row.business_name,
    description: row.description,
    tone: row.tone,
    greetingMessage: row.greeting_message,
    brandColor: row.brand_color,
    logoUrl: row.logo_url,
    businessInfo: row.business_info,
    quickReplies: safeJsonParse(row.quick_replies, []),
    allowedDomains: safeJsonParse(row.allowed_domains, []),
    notifyEmail: row.notify_email || '',
    notifyEmailEnabled: row.notify_email_enabled === undefined ? true : Boolean(row.notify_email_enabled),
    notifyWebhookUrl: row.notify_webhook_url || '',
    notifyWebhookSecret: row.notify_webhook_secret || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
