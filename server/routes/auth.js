import express from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/index.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimit.js';

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

router.post('/register', authRateLimiter, async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const name = String(req.body?.name || '').trim();

  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` });
  }
  if (name.length < 1 || name.length > 80) {
    return res.status(400).json({ error: 'Name must be between 1 and 80 characters.' });
  }

  const db = getDb();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const userId = uuidv4();
  let passwordHash;
  try {
    passwordHash = await bcrypt.hash(password, 10);
  } catch (err) {
    console.error('[Auth Register Error]', err);
    return res.status(500).json({ error: 'Could not create account. Please try again.' });
  }

  db.prepare(`
    INSERT INTO users (id, email, password_hash, name)
    VALUES (?, ?, ?, ?)
  `).run(userId, email, passwordHash, name);

  const user = { id: userId, email, name };
  const token = signToken(user);

  return res.status(201).json({ token, user });
});

router.post('/login', authRateLimiter, async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const db = getDb();
  const row = db.prepare('SELECT id, email, name, password_hash FROM users WHERE email = ?').get(email);
  let passwordMatches = false;
  if (row) {
    try {
      passwordMatches = await bcrypt.compare(password, row.password_hash);
    } catch (err) {
      console.error('[Auth Login Error]', err);
      return res.status(500).json({ error: 'Could not sign in right now. Please try again.' });
    }
  }

  // Same generic message whether the email or the password was wrong.
  if (!row || !passwordMatches) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const user = { id: row.id, email: row.email, name: row.name };
  const token = signToken(user);

  return res.json({ token, user });
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

export default router;
