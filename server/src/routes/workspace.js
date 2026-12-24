import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db } from '../db.js';
import { optionalAuth, requireAuth } from '../auth.js';

const router = Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const docsDir = path.resolve(__dirname, '../../uploads/docs');
fs.mkdirSync(docsDir, { recursive: true });

const docStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, docsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.pdf').toLowerCase().replace(/[^.a-z0-9]/g, '') || '.bin';
    const base = path.basename(file.originalname || 'document', path.extname(file.originalname || '')).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
    cb(null, `${Date.now()}-${base}${ext}`);
  },
});

const uploadDoc = multer({
  storage: docStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
});

const VALID_EVENT_TYPES = ['meeting', 'deadline', 'maintenance', 'hearing', 'inspection'];
const VALID_PRIORITIES = ['low', 'medium', 'high', 'critical'];
const VALID_TASK_STATUSES = ['pending', 'in_progress', 'completed'];
const VALID_DOC_TYPES = ['permit', 'form', 'certificate', 'report', 'policy', 'receipt'];

// ===================== CALENDAR =====================
router.get('/calendar', optionalAuth, (req, res) => {
  const userId = req.user?.id || null;
  const events = userId
    ? db
        .prepare(`
          SELECT c.*, u.name AS organizer_name
          FROM calendar_events c
          LEFT JOIN users u ON u.id = c.user_id
          WHERE c.is_public = 1 OR c.user_id = ?
          ORDER BY c.event_date ASC, c.start_time ASC
        `)
        .all(userId)
    : db
        .prepare(`
          SELECT c.*, u.name AS organizer_name
          FROM calendar_events c
          LEFT JOIN users u ON u.id = c.user_id
          WHERE c.is_public = 1
          ORDER BY c.event_date ASC, c.start_time ASC
        `)
        .all();

  // Also include active ticket SLA deadlines as calendar markers
  const ticketDeadlines = db
    .prepare(`
      SELECT id, ticket_no, title, priority, status, ward, due_date
      FROM issues
      WHERE status IN ('open', 'triaged', 'in_progress') AND due_date IS NOT NULL
      ORDER BY due_date ASC
      LIMIT 30
    `)
    .all()
    .map((t) => ({
      id: `sla-${t.id}`,
      issue_id: t.id,
      ticket_no: t.ticket_no,
      title: `SLA Due: ${t.ticket_no}`,
      description: t.title,
      event_type: 'deadline',
      event_date: String(t.due_date).slice(0, 10),
      start_time: String(t.due_date).slice(11, 16) || '17:00',
      end_time: '',
      location: t.ward,
      ward: t.ward,
      is_public: 1,
      is_sla: true,
      priority: t.priority,
    }));

  res.json({ events, ticketDeadlines });
});

router.post('/calendar', requireAuth, (req, res) => {
  const {
    title,
    description = '',
    event_type = 'meeting',
    event_date,
    start_time = '09:00',
    end_time = '10:00',
    location = '',
    ward = 'All Wards',
    is_public,
  } = req.body || {};

  if (!title || String(title).trim().length < 3) {
    return res.status(400).json({ error: 'Event title must be at least 3 characters.' });
  }
  if (!event_date || !/^\d{4}-\d{2}-\d{2}$/.test(String(event_date))) {
    return res.status(400).json({ error: 'Please provide a valid date (YYYY-MM-DD).' });
  }

  const safeType = VALID_EVENT_TYPES.includes(event_type) ? event_type : 'meeting';
  const isStaff = ['staff', 'admin'].includes(req.user.role);
  const publicFlag = isStaff ? (is_public !== false ? 1 : 0) : 0;

  const ins = db
    .prepare(`
      INSERT INTO calendar_events (title, description, event_type, event_date, start_time, end_time, location, ward, user_id, is_public)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      String(title).trim(),
      String(description).trim(),
      safeType,
      String(event_date),
      String(start_time || '09:00').slice(0, 5),
      String(end_time || '10:00').slice(0, 5),
      String(location).trim(),
      String(ward).trim(),
      req.user.id,
      publicFlag
    );

  const created = db
    .prepare(`
      SELECT c.*, u.name AS organizer_name
      FROM calendar_events c
      LEFT JOIN users u ON u.id = c.user_id
      WHERE c.id = ?
    `)
    .get(Number(ins.lastInsertRowid));

  res.status(201).json({ event: created });
});

router.delete('/calendar/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM calendar_events WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Event not found.' });

  if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You cannot delete this calendar event.' });
  }

  db.prepare('DELETE FROM calendar_events WHERE id = ?').run(id);
  res.json({ deleted: true, id });
});

// ===================== MY TASKS =====================
router.get('/tasks', requireAuth, (req, res) => {
  const { status } = req.query;
  const conditions = ['user_id = ?'];
  const params = [req.user.id];

  if (status && status !== 'all' && VALID_TASK_STATUSES.includes(status)) {
    conditions.push('status = ?');
    params.push(status);
  }

  const tasks = db
    .prepare(`
      SELECT t.*, i.id AS issue_id
      FROM tasks t
      LEFT JOIN issues i ON i.ticket_no = t.related_ticket_no
      WHERE ${conditions.join(' AND ')}
      ORDER BY
        CASE t.status WHEN 'in_progress' THEN 1 WHEN 'pending' THEN 2 ELSE 3 END ASC,
        CASE WHEN t.due_date IS NULL OR t.due_date = '' THEN 1 ELSE 0 END ASC,
        t.due_date ASC,
        t.id DESC
    `)
    .all(...params);

  res.json({ tasks });
});

router.post('/tasks', requireAuth, (req, res) => {
  const {
    title,
    notes = '',
    category = 'General',
    priority = 'medium',
    status = 'pending',
    due_date = null,
    related_ticket_no = null,
  } = req.body || {};

  if (!title || String(title).trim().length < 2) {
    return res.status(400).json({ error: 'Task title is required.' });
  }

  const safePrio = VALID_PRIORITIES.includes(priority) ? priority : 'medium';
  const safeStatus = VALID_TASK_STATUSES.includes(status) ? status : 'pending';

  const ins = db
    .prepare(`
      INSERT INTO tasks (title, notes, category, priority, status, due_date, user_id, related_ticket_no)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      String(title).trim(),
      String(notes).trim(),
      String(category).trim() || 'General',
      safePrio,
      safeStatus,
      due_date ? String(due_date).slice(0, 10) : null,
      req.user.id,
      related_ticket_no ? String(related_ticket_no).trim() : null
    );

  const created = db
    .prepare(`
      SELECT t.*, i.id AS issue_id
      FROM tasks t
      LEFT JOIN issues i ON i.ticket_no = t.related_ticket_no
      WHERE t.id = ?
    `)
    .get(Number(ins.lastInsertRowid));

  res.status(201).json({ task: created });
});

router.patch('/tasks/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Task not found.' });
  if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You cannot edit this task.' });
  }

  const b = req.body || {};
  const nextTitle = b.title !== undefined && String(b.title).trim().length >= 2 ? String(b.title).trim() : existing.title;
  const nextNotes = b.notes !== undefined ? String(b.notes).trim() : existing.notes;
  const nextCat = b.category !== undefined ? String(b.category).trim() : existing.category;
  const nextPrio = b.priority && VALID_PRIORITIES.includes(b.priority) ? b.priority : existing.priority;
  const nextStatus = b.status && VALID_TASK_STATUSES.includes(b.status) ? b.status : existing.status;
  const nextDue = b.due_date !== undefined ? (b.due_date ? String(b.due_date).slice(0, 10) : null) : existing.due_date;
  const nextTicket = b.related_ticket_no !== undefined ? (b.related_ticket_no ? String(b.related_ticket_no).trim() : null) : existing.related_ticket_no;

  db.prepare(`
    UPDATE tasks
    SET title = ?, notes = ?, category = ?, priority = ?, status = ?, due_date = ?, related_ticket_no = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(nextTitle, nextNotes, nextCat, nextPrio, nextStatus, nextDue, nextTicket, id);

  const updated = db
    .prepare(`
      SELECT t.*, i.id AS issue_id
      FROM tasks t
      LEFT JOIN issues i ON i.ticket_no = t.related_ticket_no
      WHERE t.id = ?
    `)
    .get(id);

  res.json({ task: updated });
});

router.delete('/tasks/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Task not found.' });
  if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You cannot delete this task.' });
  }
  db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
  res.json({ deleted: true, id });
});

// ===================== DOCUMENTS =====================
router.get('/documents', optionalAuth, (req, res) => {
  const userId = req.user?.id || null;
  const { doc_type, search } = req.query;
  const conditions = [userId ? '(d.is_public = 1 OR d.user_id = ?)' : 'd.is_public = 1'];
  const params = userId ? [userId] : [];

  if (doc_type && doc_type !== 'all' && VALID_DOC_TYPES.includes(doc_type)) {
    conditions.push('d.doc_type = ?');
    params.push(doc_type);
  }
  if (search && String(search).trim()) {
    const like = `%${String(search).trim()}%`;
    conditions.push('(d.title LIKE ? OR d.description LIKE ? OR d.file_name LIKE ?)');
    params.push(like, like, like);
  }

  const documents = db
    .prepare(`
      SELECT d.*, u.name AS uploaded_by_name
      FROM documents d
      LEFT JOIN users u ON u.id = d.user_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY d.uploaded_at DESC, d.id DESC
    `)
    .all(...params);

  res.json({ documents });
});

router.post('/documents', requireAuth, (req, res, next) => {
  const ct = req.headers['content-type'] || '';
  if (ct.includes('multipart/form-data')) {
    return uploadDoc.single('file')(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message });
      next();
    });
  }
  next();
}, (req, res) => {
  const { title, doc_type = 'form', description = '', is_public } = req.body || {};
  if (!title || String(title).trim().length < 3) {
    return res.status(400).json({ error: 'Document title must be at least 3 characters.' });
  }

  const safeType = VALID_DOC_TYPES.includes(doc_type) ? doc_type : 'form';
  const isStaff = ['staff', 'admin'].includes(req.user.role);
  const publicFlag = isStaff ? (String(is_public) !== 'false' ? 1 : 0) : 0;

  const fileName = req.file ? req.file.originalname : `${String(title).trim().replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
  const fileUrl = req.file ? `/uploads/docs/${req.file.filename}` : null;
  const fileSize = req.file ? req.file.size : 0;
  const mimeType = req.file ? req.file.mimetype : 'application/pdf';
  const status = isStaff ? 'verified' : 'pending';

  const ins = db
    .prepare(`
      INSERT INTO documents (title, doc_type, description, file_name, file_url, file_size, mime_type, status, user_id, is_public)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(String(title).trim(), safeType, String(description).trim(), fileName, fileUrl, fileSize, mimeType, status, req.user.id, publicFlag);

  const created = db
    .prepare(`
      SELECT d.*, u.name AS uploaded_by_name
      FROM documents d
      LEFT JOIN users u ON u.id = d.user_id
      WHERE d.id = ?
    `)
    .get(Number(ins.lastInsertRowid));

  res.status(201).json({ document: created });
});

router.delete('/documents/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Document not found.' });

  if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You cannot delete this document.' });
  }

  db.prepare('DELETE FROM documents WHERE id = ?').run(id);
  res.json({ deleted: true, id });
});

// ===================== PROFILE SUMMARY =====================
router.get('/profile/summary', requireAuth, (req, res) => {
  const uid = req.user.id;
  const ticketsReported = Number(db.prepare('SELECT COUNT(*) AS c FROM issues WHERE reporter_id = ?').get(uid).c);
  const ticketsAssigned = Number(db.prepare("SELECT COUNT(*) AS c FROM issues WHERE assigned_to = ? AND status IN ('open', 'triaged', 'in_progress')").get(uid).c);
  const tasksTotal = Number(db.prepare('SELECT COUNT(*) AS c FROM tasks WHERE user_id = ?').get(uid).c);
  const tasksOpen = Number(db.prepare("SELECT COUNT(*) AS c FROM tasks WHERE user_id = ? AND status != 'completed'").get(uid).c);
  const tasksCompleted = Number(db.prepare("SELECT COUNT(*) AS c FROM tasks WHERE user_id = ? AND status = 'completed'").get(uid).c);
  const documentsCount = Number(db.prepare('SELECT COUNT(*) AS c FROM documents WHERE is_public = 1 OR user_id = ?').get(uid).c);
  const upcomingEvents = Number(db.prepare("SELECT COUNT(*) AS c FROM calendar_events WHERE event_date >= date('now') AND (is_public = 1 OR user_id = ?)").get(uid).c);
  const commentsPosted = Number(db.prepare('SELECT COUNT(*) AS c FROM issue_comments WHERE user_id = ?').get(uid).c);

  res.json({
    summary: {
      ticketsReported,
      ticketsAssigned,
      tasksTotal,
      tasksOpen,
      tasksCompleted,
      documentsCount,
      upcomingEvents,
      commentsPosted,
    },
  });
});

export default router;
