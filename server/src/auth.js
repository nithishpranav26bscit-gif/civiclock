import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const secretFile = path.resolve(__dirname, '../data/.jwt_secret');

function loadJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16) {
    return process.env.JWT_SECRET;
  }
  try {
    if (fs.existsSync(secretFile)) {
      const saved = fs.readFileSync(secretFile, 'utf8').trim();
      if (saved.length >= 32) return saved;
    }
    fs.mkdirSync(path.dirname(secretFile), { recursive: true });
    const generated = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(secretFile, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(48).toString('hex');
  }
}

const JWT_SECRET = loadJwtSecret();
const JWT_ISSUER = 'civicdesk-api';
const JWT_AUDIENCE = 'civicdesk-client';

export function signToken(user) {
  return jwt.sign(
    {
      sub: String(user.id),
      role: user.role,
      tv: Number(user.token_version || 0),
    },
    JWT_SECRET,
    {
      algorithm: 'HS256',
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn: '24h',
    }
  );
}

function verifyJwt(token) {
  return jwt.verify(token, JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}

export function publicUserSelect(alias = 'u') {
  return `
    ${alias}.id,
    ${alias}.name,
    ${alias}.email,
    ${alias}.role,
    ${alias}.department_id,
    ${alias}.phone,
    ${alias}.neighborhood,
    ${alias}.avatar_color,
    ${alias}.created_at
  `;
}

export function getUserById(id) {
  return db
    .prepare(`
      SELECT ${publicUserSelect('u')}, d.name AS department_name, d.code AS department_code, d.color AS department_color
      FROM users u
      LEFT JOIN departments d ON d.id = u.department_id
      WHERE u.id = ?
    `)
    .get(id);
}

function getUserWithTokenVersion(id) {
  return db
    .prepare(`
      SELECT ${publicUserSelect('u')}, u.token_version, d.name AS department_name, d.code AS department_code, d.color AS department_color
      FROM users u
      LEFT JOIN departments d ON d.id = u.department_id
      WHERE u.id = ?
    `)
    .get(id);
}

function extractToken(req) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

export function optionalAuth(req, _res, next) {
  const token = extractToken(req);
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const payload = verifyJwt(token);
    const record = getUserWithTokenVersion(Number(payload.sub));
    if (record && Number(record.token_version || 0) === Number(payload.tv || 0)) {
      const { token_version: _tv, ...safeUser } = record;
      req.user = safeUser;
    } else {
      req.user = null;
    }
  } catch {
    req.user = null;
  }
  next();
}

export function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  try {
    const payload = verifyJwt(token);
    const record = getUserWithTokenVersion(Number(payload.sub));
    if (!record) {
      return res.status(401).json({ error: 'User account not found.' });
    }
    if (Number(record.token_version || 0) !== Number(payload.tv || 0)) {
      return res.status(401).json({ error: 'Session has been signed out. Please sign in again.' });
    }
    const { token_version: _tv, ...safeUser } = record;
    req.user = safeUser;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token. Please sign in again.' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to perform this action.' });
    }
    next();
  };
}
