import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultDbPath = path.resolve(__dirname, '../data/civicdesk.db');
export const DB_PATH = process.env.DB_PATH ? path.resolve(process.env.DB_PATH) : defaultDbPath;

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
`);

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      code TEXT NOT NULL UNIQUE,
      color TEXT NOT NULL DEFAULT '#1D4ED8',
      head_name TEXT NOT NULL DEFAULT '',
      sla_hours INTEGER NOT NULL DEFAULT 72,
      description TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'staff', 'admin')),
      department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
      phone TEXT NOT NULL DEFAULT '',
      neighborhood TEXT NOT NULL DEFAULT '',
      avatar_color TEXT NOT NULL DEFAULT '#0F4C81',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS issues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_no TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      department_id INTEGER NOT NULL REFERENCES departments(id),
      priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'triaged', 'in_progress', 'resolved', 'closed')),
      reporter_id INTEGER NOT NULL REFERENCES users(id),
      assigned_to INTEGER REFERENCES users(id) ON DELETE SET NULL,
      location_text TEXT NOT NULL,
      ward TEXT NOT NULL,
      map_x REAL NOT NULL DEFAULT 50,
      map_y REAL NOT NULL DEFAULT 50,
      photo_url TEXT,
      upvotes_count INTEGER NOT NULL DEFAULT 0,
      due_date TEXT,
      resolved_at TEXT,
      satisfaction_rating INTEGER CHECK (satisfaction_rating IS NULL OR (satisfaction_rating >= 1 AND satisfaction_rating <= 5)),
      satisfaction_feedback TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS issue_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      issue_id INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id),
      body TEXT NOT NULL,
      is_internal INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS issue_activity (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      issue_id INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
      actor_id INTEGER NOT NULL REFERENCES users(id),
      action TEXT NOT NULL,
      old_value TEXT,
      new_value TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS issue_upvotes (
      issue_id INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (issue_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'update' CHECK (type IN ('advisory', 'maintenance', 'emergency', 'update')),
      ward TEXT NOT NULL DEFAULT 'All Wards',
      author_id INTEGER NOT NULL REFERENCES users(id),
      is_pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      issue_id INTEGER REFERENCES issues(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_issues_status ON issues(status);
    CREATE INDEX IF NOT EXISTS idx_issues_department ON issues(department_id);
    CREATE INDEX IF NOT EXISTS idx_issues_ward ON issues(ward);
    CREATE INDEX IF NOT EXISTS idx_issues_created ON issues(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_comments_issue ON issue_comments(issue_id);
    CREATE INDEX IF NOT EXISTS idx_activity_issue ON issue_activity(issue_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);

    CREATE TABLE IF NOT EXISTS calendar_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      event_type TEXT NOT NULL DEFAULT 'meeting' CHECK (event_type IN ('meeting', 'deadline', 'maintenance', 'hearing', 'inspection')),
      event_date TEXT NOT NULL,
      start_time TEXT NOT NULL DEFAULT '09:00',
      end_time TEXT NOT NULL DEFAULT '10:00',
      location TEXT NOT NULL DEFAULT '',
      ward TEXT NOT NULL DEFAULT 'All Wards',
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      is_public INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'General',
      priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
      due_date TEXT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      related_ticket_no TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      doc_type TEXT NOT NULL DEFAULT 'form' CHECK (doc_type IN ('permit', 'form', 'certificate', 'report', 'policy', 'receipt')),
      description TEXT NOT NULL DEFAULT '',
      file_name TEXT NOT NULL,
      file_url TEXT,
      file_size INTEGER NOT NULL DEFAULT 0,
      mime_type TEXT NOT NULL DEFAULT 'application/pdf',
      status TEXT NOT NULL DEFAULT 'verified' CHECK (status IN ('verified', 'pending', 'archived')),
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      is_public INTEGER NOT NULL DEFAULT 1,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_calendar_date ON calendar_events(event_date);
    CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id, status);
    CREATE INDEX IF NOT EXISTS idx_documents_type ON documents(doc_type);

    CREATE TABLE IF NOT EXISTS gov_services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
      short_description TEXT NOT NULL,
      description TEXT NOT NULL,
      eligibility_json TEXT NOT NULL DEFAULT '[]',
      required_docs_json TEXT NOT NULL DEFAULT '[]',
      steps_json TEXT NOT NULL DEFAULT '[]',
      processing_time TEXT NOT NULL DEFAULT '5–7 business days',
      fee_amount TEXT NOT NULL DEFAULT 'Free',
      is_free INTEGER NOT NULL DEFAULT 1,
      delivery_mode TEXT NOT NULL DEFAULT 'online' CHECK (delivery_mode IN ('online', 'in_person', 'hybrid')),
      icon TEXT NOT NULL DEFAULT 'file-text',
      ticket_category TEXT NOT NULL DEFAULT 'other',
      applications_count INTEGER NOT NULL DEFAULT 0,
      is_featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_gov_services_category ON gov_services(category);
  `);

  // Safe migration: add token_version column for server-side logout revocation
  const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!userCols.includes('token_version')) {
    db.exec('ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0');
  }

  // Safe migration: add structured age, residency & eligibility fields on gov_services
  const svcCols = db.prepare('PRAGMA table_info(gov_services)').all().map((c) => c.name);
  const addSvcCol = (name, def) => {
    if (!svcCols.includes(name)) {
      db.exec(`ALTER TABLE gov_services ADD COLUMN ${name} ${def}`);
    }
  };
  addSvcCol('min_age', 'INTEGER DEFAULT NULL');
  addSvcCol('max_age', 'INTEGER DEFAULT NULL');
  addSvcCol('age_requirement', "TEXT NOT NULL DEFAULT '18 years or older'");
  addSvcCol('residency_requirement', "TEXT NOT NULL DEFAULT 'City resident within municipal limits'");
  addSvcCol('income_limit', "TEXT NOT NULL DEFAULT 'No income restriction'");
  addSvcCol('eligibility_notes', "TEXT NOT NULL DEFAULT ''");
  addSvcCol('updated_at', 'TEXT DEFAULT NULL');
}

export function generateTicketNo() {
  const year = new Date().getFullYear();
  const seqRow = db
    .prepare("SELECT seq FROM sqlite_sequence WHERE name = 'issues'")
    .get();
  const maxRow = db
    .prepare('SELECT MAX(id) AS maxId FROM issues')
    .get();
  const base = Math.max(Number(seqRow?.seq || 0), Number(maxRow?.maxId || 0));
  return `CD-${year}-${base + 1001}`;
}

export function runInTransaction(fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
