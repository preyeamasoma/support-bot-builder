import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config.js';
import { getDb } from './index.js';
import { DEMO_INFO_BLOCKS, DEMO_FAQS } from './demoKnowledge.js';

export const DEMO_EMAIL = 'demo@hearthandcrumb.test';
export const DEMO_BOT_ID = 'hearth-crumb-bakery';

export function getDemoSeedData() {
  return {
    bot: {
      businessName: 'Hearth & Crumb Bakery',
      description: 'Neighborhood artisan sourdough, laminated pastries, and custom celebration cakes in Portland.',
      tone: 'friendly',
      greetingMessage: 'Welcome to Hearth & Crumb! Ask me about today\'s loaves, hours, allergens, or custom cake orders.',
      brandColor: '#1e3fd0',
      logoUrl: '',
      businessInfo: DEMO_INFO_BLOCKS.join('\n\n'),
      quickReplies: [
        'What are your opening hours?',
        'Where are you located?',
        'What\'s on your menu?',
        'Do you have any vegan options?',
        'How do I order a custom cake?',
        'Do you offer delivery?',
      ],
    },
    faqs: DEMO_FAQS.map((faq) => ({ ...faq })),
  };
}

// The demo page is served by the backend itself, so its origin is the public
// backend origin. Include Render's auto-provided URL as a fallback.
function getDemoAllowedDomains() {
  const domains = new Set([
    'http://localhost:5173',
    'http://localhost:4000',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:4000',
  ]);

  for (const candidate of [
    process.env.PUBLIC_SERVER_URL,
    process.env.RENDER_EXTERNAL_URL,
    config.publicServerUrl,
  ]) {
    if (!candidate) continue;
    try {
      const url = new URL(candidate);
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        domains.add(url.origin);
      }
    } catch {
      // Ignore malformed URL and continue with the other candidates.
    }
  }

  return [...domains];
}

/**
 * Seeds a ready-to-test demo business owner and a fictional bakery
 * ("Hearth & Crumb Bakery") along with FAQs, sample conversations, and a lead.
 * Safe to run repeatedly (idempotent via fixed demo IDs/emails).
 */
export function seedDatabase({ forceReset = false } = {}) {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_SEED !== 'true') {
    console.error('Refusing to seed demo data when NODE_ENV=production. Set ALLOW_DEMO_SEED=true to override.');
    process.exit(1);
  }

  const db = getDb();

  const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(DEMO_EMAIL);

  if (existingUser && !forceReset) {
    console.log('Seed data already exists (demo@hearthandcrumb.test). Skipping.');
    return { skipped: true };
  }

  if (existingUser && forceReset) {
    db.prepare('DELETE FROM users WHERE id = ?').run(existingUser.id);
  }

  const userId = 'demo-user-bakery';
  const botId = DEMO_BOT_ID;
  const passwordHash = bcrypt.hashSync('bakery123', 10);

  const insertAll = db.transaction(() => {
    db.prepare(`
      INSERT INTO users (id, email, password_hash, name)
      VALUES (?, ?, ?, ?)
    `).run(userId, DEMO_EMAIL, passwordHash, 'Clara Vance (Owner)');

    const demo = getDemoSeedData();

    db.prepare(`
      INSERT INTO bots (
        id, user_id, business_name, description, tone, greeting_message,
        brand_color, logo_url, business_info, quick_replies, allowed_domains
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      botId,
      userId,
      demo.bot.businessName,
      demo.bot.description,
      demo.bot.tone,
      demo.bot.greetingMessage,
      demo.bot.brandColor,
      demo.bot.logoUrl,
      demo.bot.businessInfo,
      JSON.stringify(demo.bot.quickReplies),
      JSON.stringify(getDemoAllowedDomains())
    );

    const insertFaq = db.prepare(`
      INSERT INTO faqs (id, bot_id, question, answer, keywords, sort_order)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    demo.faqs.forEach((faq, idx) => {
      const keywords = Array.isArray(faq.keywords)
        ? faq.keywords.map((keyword) => String(keyword || '').trim()).filter(Boolean).join(', ')
        : String(faq.keywords || '').trim();
      insertFaq.run(uuidv4(), botId, faq.question, faq.answer, keywords || null, idx);
    });

    // Seed two realistic sample conversations so Analytics and Conversations aren't empty
    const conv1Id = uuidv4();
    const conv2Id = uuidv4();

    db.prepare(`
      INSERT INTO conversations (id, bot_id, visitor_session_id, visitor_origin, created_at, updated_at)
      VALUES (?, ?, ?, ?, datetime('now', '-2 days'), datetime('now', '-2 days', '+5 minutes'))
    `).run(conv1Id, botId, 'seed-visitor-001', 'http://localhost:5173');

    db.prepare(`
      INSERT INTO conversations (id, bot_id, visitor_session_id, visitor_origin, created_at, updated_at)
      VALUES (?, ?, ?, ?, datetime('now', '-1 day'), datetime('now', '-1 day', '+3 minutes'))
    `).run(conv2Id, botId, 'seed-visitor-002', 'http://localhost:5173');

    const insertMsg = db.prepare(`
      INSERT INTO messages (id, conversation_id, role, content, is_unanswered, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    insertMsg.run(uuidv4(), conv1Id, 'user', 'Are you open on Mondays?', 0, new Date(Date.now() - 2 * 86400_000).toISOString());
    insertMsg.run(
      uuidv4(),
      conv1Id,
      'assistant',
      'We are closed on Mondays! You can visit us Tuesday–Friday from 7:00 AM to 4:00 PM, or Saturday–Sunday from 7:30 AM to 3:00 PM.',
      0,
      new Date(Date.now() - 2 * 86400_000 + 5000).toISOString()
    );

    insertMsg.run(uuidv4(), conv2Id, 'user', 'Can you cater espresso bars for a 120-person wedding?', 0, new Date(Date.now() - 86400_000).toISOString());
    insertMsg.run(
      uuidv4(),
      conv2Id,
      'assistant',
      "I don't have information about full-service espresso bar catering for weddings in our current knowledge base. I'd love to connect you with our team directly—click \"Talk to a human\" below and leave your name and email so Clara can follow up!",
      1,
      new Date(Date.now() - 86400_000 + 4000).toISOString()
    );

    db.prepare(`
      INSERT INTO leads (id, bot_id, conversation_id, name, email, message, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(),
      botId,
      conv2Id,
      'Jordan Rivera',
      'jordan.rivera@example.com',
      'Interested in pastry & espresso catering for 120 wedding guests in June.',
      new Date(Date.now() - 86400_000 + 30000).toISOString()
    );
  });

  insertAll();
  console.log('Seeded demo owner (demo@hearthandcrumb.test / bakery123) and bot "hearth-crumb-bakery".');
  return { skipped: false, botId };
}

// Allow running directly via `node db/seed.js`
if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  const forceReset = process.argv.includes('--reset');
  seedDatabase({ forceReset });
}
