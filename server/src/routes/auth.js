import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { signToken, requireAuth, getUserById } from '../auth.js';

const router = Router();

const AVATAR_COLORS = ['#0F4C81', '#0D9488', '#2563EB', '#4F46E5', '#059669', '#D97706', '#7C3AED'];

router.post('/register', (req, res) => {
  const { name, email, password, phone = '', neighborhood = 'Ward 2 - Civic Core' } = req.body || {};

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    return res.status(400).json({ error: 'Please provide your full name (at least 2 characters).' });
  }
  if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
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
      INSERT INTO users (name, email, password_hash, role, phone, neighborhood, avatar_color)
      VALUES (?, ?, ?, 'citizen', ?, ?, ?)
    `)
    .run(name.trim(), normalizedEmail, passwordHash, String(phone).trim(), String(neighborhood).trim(), avatarColor);

  const user = getUserById(Number(result.lastInsertRowid));
  const token = signToken(user);

  res.status(201).json({ token, user });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const record = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);
  if (!record || !bcrypt.compareSync(String(password), record.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const user = getUserById(record.id);
  const token = signToken(user);
  res.json({ token, user });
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
    updates.push('phone = ?');
    params.push(String(phone).trim());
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
