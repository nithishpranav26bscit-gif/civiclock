import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { signToken, requireAuth, getUserById } from '../auth.js';

const router = Router();

const AVATAR_COLORS = ['#0A2E5C', '#0F4C81', '#145DA0', '#1D4ED8', '#0369A1', '#0B7A75'];
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;
const DUMMY_HASH = bcrypt.hashSync('timing-defense-placeholder-password', 10);

// Lightweight in-memory rate limiter for auth endpoints (brute-force protection)
const authAttempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 25;

function authRateLimit(req, res, next) {
  const ip = req.ip || req.socket?.remoteAddress || 'local';
  const key = `${ip}:${req.path}`;
  const now = Date.now();
  const entry = authAttempts.get(key);

  if (!entry || now > entry.resetAt) {
    authAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return next();
  }

  entry.count += 1;
  if (entry.count > MAX_ATTEMPTS) {
    const retryMinutes = Math.max(1, Math.ceil((entry.resetAt - now) / 60000));
    return res.status(429).json({
      error: `Too many authentication attempts. Please try again in ${retryMinutes} minute${retryMinutes === 1 ? '' : 's'}.`,
    });
  }
  next();
}

function validatePasswordStrength(password) {
  if (typeof password !== 'string') return 'Password is required.';
  if (password.length < 8) return 'Password must be at least 8 characters long.';
  if (password.length > 128) return 'Password must be 128 characters or fewer.';
  if (!/[A-Z]/.test(password)) return 'Password must include at least one uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must include at least one lowercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must include at least one number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include at least one special character.';
  return null;
}

router.post('/register', authRateLimit, (req, res) => {
  const { name, email, password, confirmPassword, phone = '', neighborhood = 'Ward 2 - Civic Core' } = req.body || {};

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    return res.status(400).json({ error: 'Please provide your full name (at least 2 characters).' });
  }
  if (name.trim().length > 80) {
    return res.status(400).json({ error: 'Full name must be 80 characters or fewer.' });
  }
  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }

  const pwdError = validatePasswordStrength(password);
  if (pwdError) {
    return res.status(400).json({ error: pwdError });
  }

  if (confirmPassword !== undefined && confirmPassword !== password) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  const cleanPhone = String(phone || '').trim();
  if (cleanPhone && !/^[+\d\s()\-]{7,20}$/.test(cleanPhone)) {
    return res.status(400).json({ error: 'Please provide a valid phone number.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

  const result = db
    .prepare(`
      INSERT INTO users (name, email, password_hash, role, phone, neighborhood, avatar_color, token_version)
      VALUES (?, ?, ?, 'citizen', ?, ?, ?, 0)
    `)
    .run(name.trim(), normalizedEmail, passwordHash, cleanPhone, String(neighborhood).trim() || 'Ward 2 - Civic Core', avatarColor);

  const rawUser = db.prepare('SELECT id, role, token_version FROM users WHERE id = ?').get(Number(result.lastInsertRowid));
  const user = getUserById(rawUser.id);
  const token = signToken(rawUser);

  res.status(201).json({ token, user });
});

router.post('/login', authRateLimit, (req, res) => {
  const { email, password } = req.body || {};

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const record = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);

  // Constant-time-style comparison even when email does not exist
  const validPassword = record
    ? bcrypt.compareSync(password, record.password_hash)
    : bcrypt.compareSync(password, DUMMY_HASH) && false;

  if (!record || !validPassword) {
    return res.status(401).json({ error: 'Invalid email or password. Please check your credentials.' });
  }

  const user = getUserById(record.id);
  const token = signToken(record);
  res.json({ token, user });
});

// Server-side logout: increments token_version to immediately invalidate existing JWTs
router.post('/logout', requireAuth, (req, res) => {
  db.prepare('UPDATE users SET token_version = token_version + 1 WHERE id = ?').run(req.user.id);
  res.json({ loggedOut: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.patch('/me', requireAuth, (req, res) => {
  const { name, phone, neighborhood } = req.body || {};
  const updates = [];
  const params = [];

  if (name !== undefined) {
    if (typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters.' });
    }
    updates.push('name = ?');
    params.push(name.trim());
  }
  if (phone !== undefined) {
    const cleanPhone = String(phone).trim();
    if (cleanPhone && !/^[+\d\s()\-]{7,20}$/.test(cleanPhone)) {
      return res.status(400).json({ error: 'Please provide a valid phone number.' });
    }
    updates.push('phone = ?');
    params.push(cleanPhone);
  }
  if (neighborhood !== undefined) {
    updates.push('neighborhood = ?');
    params.push(String(neighborhood).trim());
  }

  if (updates.length === 0) {
    return res.json({ user: req.user });
  }

  params.push(req.user.id);
  db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);

  res.json({ user: getUserById(req.user.id) });
});

export default router;
