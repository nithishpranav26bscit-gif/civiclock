import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db, generateTicketNo, runInTransaction } from '../db.js';
import { optionalAuth, requireAuth, requireRole } from '../auth.js';
import {
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  PRIORITY_SLA_MULTIPLIER,
  sanitizeCsvCell,
} from '../constants.js';

const router = Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.resolve(__dirname, '../../uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.jpg').toLowerCase().replace(/[^.a-z0-9]/g, '') || '.jpg';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `issue-${unique}${ext}`);
  },
});

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, WebP, or GIF image uploads are allowed.'));
    }
    cb(null, true);
  },
});

const ISSUE_SELECT = `
  SELECT
    i.*,
    d.name AS department_name,
    d.code AS department_code,
    d.color AS department_color,
    d.sla_hours AS department_sla_hours,
    r.name AS reporter_name,
    r.email AS reporter_email,
    r.avatar_color AS reporter_color,
    a.name AS assignee_name,
    a.email AS assignee_email,
    a.avatar_color AS assignee_color,
    (SELECT COUNT(*) FROM issue_comments c WHERE c.issue_id = i.id AND c.is_internal = 0) AS public_comments_count,
    (SELECT COUNT(*) FROM issue_comments c WHERE c.issue_id = i.id) AS total_comments_count
  FROM issues i
  JOIN departments d ON d.id = i.department_id
  JOIN users r ON r.id = i.reporter_id
  LEFT JOIN users a ON a.id = i.assigned_to
`;

function buildFilterQuery(query, currentUser) {
  const conditions = [];
  const params = [];

  if (query.search && String(query.search).trim()) {
    const like = `%${String(query.search).trim()}%`;
    conditions.push('(i.title LIKE ? OR i.description LIKE ? OR i.ticket_no LIKE ? OR i.location_text LIKE ? OR i.ward LIKE ?)');
    params.push(like, like, like, like, like);
  }
  if (query.status && query.status !== 'all') {
    const list = String(query.status).split(',').filter((s) => ISSUE_STATUSES.includes(s));
    if (list.length) {
      conditions.push(`i.status IN (${list.map(() => '?').join(',')})`);
      params.push(...list);
    }
  }
  if (query.priority && query.priority !== 'all') {
    const list = String(query.priority).split(',').filter((p) => ISSUE_PRIORITIES.includes(p));
    if (list.length) {
      conditions.push(`i.priority IN (${list.map(() => '?').join(',')})`);
      params.push(...list);
    }
  }
  if (query.category && query.category !== 'all') {
    conditions.push('i.category = ?');
    params.push(String(query.category));
  }
  if (query.department_id && query.department_id !== 'all') {
    conditions.push('i.department_id = ?');
    params.push(Number(query.department_id));
  }
  if (query.ward && query.ward !== 'all') {
    conditions.push('i.ward = ?');
    params.push(String(query.ward));
  }
  if (query.scope === 'mine' && currentUser) {
    conditions.push('i.reporter_id = ?');
    params.push(currentUser.id);
  }
  if (query.scope === 'assigned' && currentUser) {
    conditions.push('i.assigned_to = ?');
    params.push(currentUser.id);
  }
  if (query.assigned_to === 'unassigned') {
    conditions.push('i.assigned_to IS NULL');
  } else if (query.assigned_to && Number(query.assigned_to)) {
    conditions.push('i.assigned_to = ?');
    params.push(Number(query.assigned_to));
  }
  if (query.overdue === 'true') {
    conditions.push("i.status IN ('open', 'triaged', 'in_progress') AND i.due_date IS NOT NULL AND i.due_date < datetime('now')");
  }

  return {
    whereSql: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

function getOrderSql(sort) {
  switch (sort) {
    case 'oldest':
      return 'ORDER BY i.created_at ASC';
    case 'upvotes':
      return 'ORDER BY i.upvotes_count DESC, i.created_at DESC';
    case 'priority':
      return `ORDER BY CASE i.priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END ASC, i.created_at DESC`;
    case 'due':
      return 'ORDER BY CASE WHEN i.due_date IS NULL THEN 1 ELSE 0 END, i.due_date ASC';
    case 'updated':
      return 'ORDER BY i.updated_at DESC';
    default:
      return 'ORDER BY i.created_at DESC';
  }
}

function formatIssueForUser(row, currentUser, upvotedSet) {
  const isStaff = currentUser && ['staff', 'admin'].includes(currentUser.role);
  const now = Date.now();
  const dueMs = row.due_date ? new Date(row.due_date.replace(' ', 'T') + 'Z').getTime() : null;
  const isActive = ['open', 'triaged', 'in_progress'].includes(row.status);
  const isOverdue = Boolean(isActive && dueMs && dueMs < now);

  return {
    ...row,
    comments_count: isStaff ? row.total_comments_count : row.public_comments_count,
    has_upvoted: upvotedSet ? upvotedSet.has(row.id) : false,
    is_overdue: isOverdue,
  };
}

// Export CSV (placed before /:id)
router.get('/export/csv', requireAuth, requireRole('staff', 'admin'), (req, res) => {
  const { whereSql, params } = buildFilterQuery(req.query, req.user);
  const rows = db.prepare(`${ISSUE_SELECT} ${whereSql} ${getOrderSql(req.query.sort)}`).all(...params);

  const headers = [
    'Ticket No',
    'Title',
    'Category',
    'Department',
    'Priority',
    'Status',
    'Ward',
    'Location',
    'Reporter',
    'Assignee',
    'Upvotes',
    'Created At',
    'Due Date',
    'Resolved At',
    'Rating',
  ];

  const lines = [headers.map(sanitizeCsvCell).join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.ticket_no,
        r.title,
        r.category,
        r.department_name,
        r.priority,
        r.status,
        r.ward,
        r.location_text,
        r.reporter_name,
        r.assignee_name || 'Unassigned',
        r.upvotes_count,
        r.created_at,
        r.due_date || '',
        r.resolved_at || '',
        r.satisfaction_rating || '',
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="civicdesk-issues-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(lines.join('\r\n'));
});

// List issues
router.get('/', optionalAuth, (req, res) => {
  const { whereSql, params } = buildFilterQuery(req.query, req.user);
  const orderSql = getOrderSql(req.query.sort);
  const limit = Math.max(1, Math.min(200, Number(req.query.limit) || 50));
  const page = Math.max(1, Number(req.query.page) || 1);
  const offset = (page - 1) * limit;

  const total = Number(db.prepare(`SELECT COUNT(*) AS count FROM issues i ${whereSql}`).get(...params).count);
  const rows = db.prepare(`${ISSUE_SELECT} ${whereSql} ${orderSql} LIMIT ? OFFSET ?`).all(...params, limit, offset);

  let upvotedSet = new Set();
  if (req.user && rows.length) {
    const ids = rows.map((r) => r.id);
    const votes = db
      .prepare(`SELECT issue_id FROM issue_upvotes WHERE user_id = ? AND issue_id IN (${ids.map(() => '?').join(',')})`)
      .all(req.user.id, ...ids);
    upvotedSet = new Set(votes.map((v) => v.issue_id));
  }

  res.json({
    issues: rows.map((r) => formatIssueForUser(r, req.user, upvotedSet)),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

// Single issue detail
router.get('/:id', optionalAuth, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare(`${ISSUE_SELECT} WHERE i.id = ?`).get(id);
  if (!row) return res.status(404).json({ error: 'Issue not found.' });

  const isStaff = req.user && ['staff', 'admin'].includes(req.user.role);
  const upvotedSet = new Set();
  if (req.user) {
    const vote = db.prepare('SELECT 1 FROM issue_upvotes WHERE issue_id = ? AND user_id = ?').get(id, req.user.id);
    if (vote) upvotedSet.add(id);
  }

  const comments = db
    .prepare(`
      SELECT c.*, u.name AS author_name, u.role AS author_role, u.avatar_color AS author_color
      FROM issue_comments c
      JOIN users u ON u.id = c.user_id
      WHERE c.issue_id = ? ${isStaff ? '' : 'AND c.is_internal = 0'}
      ORDER BY c.created_at ASC
    `)
    .all(id);

  const activity = db
    .prepare(`
      SELECT a.*, u.name AS actor_name, u.role AS actor_role
      FROM issue_activity a
      JOIN users u ON u.id = a.actor_id
      WHERE a.issue_id = ?
      ORDER BY a.created_at DESC, a.id DESC
    `)
    .all(id);

  res.json({
    issue: formatIssueForUser(row, req.user, upvotedSet),
    comments,
    activity,
  });
});

// Create issue (supports multipart photo upload or JSON)
router.post('/', requireAuth, (req, res, next) => {
  const contentType = req.headers['content-type'] || '';
  if (contentType.includes('multipart/form-data')) {
    return upload.single('photo')(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message });
      next();
    });
  }
  next();
}, (req, res) => {
  const {
    title,
    description,
    category = 'other',
    priority = 'medium',
    location_text,
    ward = 'Ward 2 - Civic Core',
    map_x = 50,
    map_y = 50,
  } = req.body || {};

  if (!title || String(title).trim().length < 4) {
    return res.status(400).json({ error: 'Title must be at least 4 characters.' });
  }
  if (!description || String(description).trim().length < 10) {
    return res.status(400).json({ error: 'Description must be at least 10 characters.' });
  }
  if (!location_text || String(location_text).trim().length < 3) {
    return res.status(400).json({ error: 'Please specify a street address or landmark.' });
  }

  const catObj = ISSUE_CATEGORIES.find((c) => c.key === category) || ISSUE_CATEGORIES[ISSUE_CATEGORIES.length - 1];
  const dept = db.prepare('SELECT * FROM departments WHERE code = ?').get(catObj.departmentCode)
    || db.prepare('SELECT * FROM departments ORDER BY id ASC LIMIT 1').get();

  const safePriority = ISSUE_PRIORITIES.includes(priority) ? priority : 'medium';
  const slaHours = Math.max(4, Math.round(dept.sla_hours * PRIORITY_SLA_MULTIPLIER[safePriority]));
  const dueDate = new Date(Date.now() + slaHours * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 19);

  const safeX = Math.max(5, Math.min(95, Number(map_x) || 50));
  const safeY = Math.max(5, Math.min(95, Number(map_y) || 50));
  const photoUrl = req.file ? `/uploads/${req.file.filename}` : null;

  const createdIssueId = runInTransaction(() => {
    const ticketNo = generateTicketNo();
    const resInsert = db
      .prepare(`
        INSERT INTO issues (
          ticket_no, title, description, category, department_id, priority, status,
          reporter_id, location_text, ward, map_x, map_y, photo_url, upvotes_count, due_date
        ) VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, ?, ?, 1, ?)
      `)
      .run(
        ticketNo,
        String(title).trim(),
        String(description).trim(),
        catObj.key,
        dept.id,
        safePriority,
        req.user.id,
        String(location_text).trim(),
        String(ward).trim(),
        safeX,
        safeY,
        photoUrl,
        dueDate
      );

    const newId = Number(resInsert.lastInsertRowid);
    db.prepare('INSERT INTO issue_upvotes (issue_id, user_id) VALUES (?, ?)').run(newId, req.user.id);
    db.prepare(`
      INSERT INTO issue_activity (issue_id, actor_id, action, old_value, new_value)
      VALUES (?, ?, 'created', NULL, 'open')
    `).run(newId, req.user.id);

    // Notify staff in the department + admins
    const staffRecipients = db
      .prepare("SELECT id FROM users WHERE role = 'admin' OR (role = 'staff' AND department_id = ?)")
      .all(dept.id);

    const insertNotif = db.prepare(`
      INSERT INTO notifications (user_id, issue_id, title, message)
      VALUES (?, ?, ?, ?)
    `);
    for (const s of staffRecipients) {
      if (s.id !== req.user.id) {
        insertNotif.run(
          s.id,
          newId,
          `New ${safePriority} ticket: ${ticketNo}`,
          `${String(title).trim()} — ${String(ward).trim()}`
        );
      }
    }

    return newId;
  });

  const created = db.prepare(`${ISSUE_SELECT} WHERE i.id = ?`).get(createdIssueId);
  res.status(201).json({ issue: formatIssueForUser(created, req.user, new Set([createdIssueId])) });
});

// Update issue
router.patch('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM issues WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Issue not found.' });

  const isStaff = ['staff', 'admin'].includes(req.user.role);
  const isReporter = existing.reporter_id === req.user.id;

  if (!isStaff && !isReporter) {
    return res.status(403).json({ error: 'You do not have permission to edit this issue.' });
  }

  const body = req.body || {};
  const updates = [];
  const params = [];
  const activityLogs = [];

  if (isReporter && (existing.status === 'open' || isStaff)) {
    if (body.title !== undefined && String(body.title).trim().length >= 4) {
      updates.push('title = ?');
      params.push(String(body.title).trim());
    }
    if (body.description !== undefined && String(body.description).trim().length >= 10) {
      updates.push('description = ?');
      params.push(String(body.description).trim());
    }
    if (body.location_text !== undefined && String(body.location_text).trim().length >= 3) {
      updates.push('location_text = ?');
      params.push(String(body.location_text).trim());
    }
  }

  let notifyReporterMsg = null;

  if (isStaff) {
    if (body.status !== undefined && ISSUE_STATUSES.includes(body.status) && body.status !== existing.status) {
      updates.push('status = ?');
      params.push(body.status);
      activityLogs.push(['status_changed', existing.status, body.status]);
      if (body.status === 'resolved' || body.status === 'closed') {
        if (!existing.resolved_at) {
          updates.push("resolved_at = datetime('now')");
        }
      } else {
        updates.push('resolved_at = NULL');
      }
      notifyReporterMsg = `Status changed from ${existing.status.replace('_', ' ')} to ${body.status.replace('_', ' ')}.`;
    }

    if (body.priority !== undefined && ISSUE_PRIORITIES.includes(body.priority) && body.priority !== existing.priority) {
      updates.push('priority = ?');
      params.push(body.priority);
      activityLogs.push(['priority_changed', existing.priority, body.priority]);
    }

    if (body.department_id !== undefined && Number(body.department_id) !== existing.department_id) {
      const nextDept = db.prepare('SELECT id, name FROM departments WHERE id = ?').get(Number(body.department_id));
      if (!nextDept) return res.status(400).json({ error: 'Invalid department.' });
      const oldDept = db.prepare('SELECT name FROM departments WHERE id = ?').get(existing.department_id);
      updates.push('department_id = ?');
      params.push(nextDept.id);
      activityLogs.push(['department_changed', oldDept?.name || '', nextDept.name]);
    }

    if (body.assigned_to !== undefined) {
      const nextAssigneeId = body.assigned_to ? Number(body.assigned_to) : null;
      if (nextAssigneeId !== existing.assigned_to) {
        let nextName = 'Unassigned';
        if (nextAssigneeId) {
          const assigneeUser = db.prepare("SELECT id, name FROM users WHERE id = ? AND role IN ('staff', 'admin')").get(nextAssigneeId);
          if (!assigneeUser) return res.status(400).json({ error: 'Assignee must be a staff or admin user.' });
          nextName = assigneeUser.name;
        }
        const oldUser = existing.assigned_to
          ? db.prepare('SELECT name FROM users WHERE id = ?').get(existing.assigned_to)
          : null;
        updates.push('assigned_to = ?');
        params.push(nextAssigneeId);
        activityLogs.push(['assigned', oldUser?.name || 'Unassigned', nextName]);
      }
    }
  }

  if (updates.length === 0) {
    const unchanged = db.prepare(`${ISSUE_SELECT} WHERE i.id = ?`).get(id);
    return res.json({ issue: formatIssueForUser(unchanged, req.user) });
  }

  updates.push("updated_at = datetime('now')");
  params.push(id);

  runInTransaction(() => {
    db.prepare(`UPDATE issues SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    const insertAct = db.prepare(`
      INSERT INTO issue_activity (issue_id, actor_id, action, old_value, new_value)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const [action, oldVal, newVal] of activityLogs) {
      insertAct.run(id, req.user.id, action, oldVal, newVal);
    }

    if (notifyReporterMsg && existing.reporter_id !== req.user.id) {
      db.prepare(`
        INSERT INTO notifications (user_id, issue_id, title, message)
        VALUES (?, ?, ?, ?)
      `).run(existing.reporter_id, id, `Update on ${existing.ticket_no}`, notifyReporterMsg);
    }

    if (body.assigned_to && Number(body.assigned_to) !== existing.assigned_to && Number(body.assigned_to) !== req.user.id) {
      db.prepare(`
        INSERT INTO notifications (user_id, issue_id, title, message)
        VALUES (?, ?, ?, ?)
      `).run(Number(body.assigned_to), id, `Assigned ticket ${existing.ticket_no}`, existing.title);
    }
  });

  const updated = db.prepare(`${ISSUE_SELECT} WHERE i.id = ?`).get(id);
  const vote = db.prepare('SELECT 1 FROM issue_upvotes WHERE issue_id = ? AND user_id = ?').get(id, req.user.id);
  res.json({ issue: formatIssueForUser(updated, req.user, vote ? new Set([id]) : new Set()) });
});

// Delete issue
router.delete('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM issues WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Issue not found.' });

  const isAdmin = req.user.role === 'admin';
  const isOwnerOpen = existing.reporter_id === req.user.id && existing.status === 'open';
  if (!isAdmin && !isOwnerOpen) {
    return res.status(403).json({ error: 'Only administrators can delete active or processed issues.' });
  }

  db.prepare('DELETE FROM issues WHERE id = ?').run(id);
  res.json({ deleted: true, id });
});

// Toggle upvote
router.post('/:id/upvote', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const issue = db.prepare('SELECT id FROM issues WHERE id = ?').get(id);
  if (!issue) return res.status(404).json({ error: 'Issue not found.' });

  const result = runInTransaction(() => {
    const existingVote = db
      .prepare('SELECT 1 FROM issue_upvotes WHERE issue_id = ? AND user_id = ?')
      .get(id, req.user.id);

    let hasUpvoted;
    if (existingVote) {
      db.prepare('DELETE FROM issue_upvotes WHERE issue_id = ? AND user_id = ?').run(id, req.user.id);
      hasUpvoted = false;
    } else {
      db.prepare('INSERT INTO issue_upvotes (issue_id, user_id) VALUES (?, ?)').run(id, req.user.id);
      hasUpvoted = true;
    }

    const count = Number(db.prepare('SELECT COUNT(*) AS c FROM issue_upvotes WHERE issue_id = ?').get(id).c);
    db.prepare('UPDATE issues SET upvotes_count = ? WHERE id = ?').run(count, id);
    return { has_upvoted: hasUpvoted, upvotes_count: count };
  });

  res.json(result);
});

// Add comment
router.post('/:id/comments', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const issue = db.prepare('SELECT * FROM issues WHERE id = ?').get(id);
  if (!issue) return res.status(404).json({ error: 'Issue not found.' });

  const { body, is_internal = false } = req.body || {};
  if (!body || String(body).trim().length < 2) {
    return res.status(400).json({ error: 'Comment cannot be empty.' });
  }

  const isStaff = ['staff', 'admin'].includes(req.user.role);
  const internalFlag = isStaff && Boolean(is_internal) ? 1 : 0;

  const commentId = runInTransaction(() => {
    const ins = db
      .prepare('INSERT INTO issue_comments (issue_id, user_id, body, is_internal) VALUES (?, ?, ?, ?)')
      .run(id, req.user.id, String(body).trim(), internalFlag);

    db.prepare("UPDATE issues SET updated_at = datetime('now') WHERE id = ?").run(id);
    if (!internalFlag && issue.reporter_id !== req.user.id) {
      db.prepare(`
        INSERT INTO notifications (user_id, issue_id, title, message)
        VALUES (?, ?, ?, ?)
      `).run(issue.reporter_id, id, `New comment on ${issue.ticket_no}`, `${req.user.name} commented on "${issue.title}".`);
    }
    return Number(ins.lastInsertRowid);
  });

  const comment = db
    .prepare(`
      SELECT c.*, u.name AS author_name, u.role AS author_role, u.avatar_color AS author_color
      FROM issue_comments c
      JOIN users u ON u.id = c.user_id
      WHERE c.id = ?
    `)
    .get(commentId);

  res.status(201).json({ comment });
});

// Citizen satisfaction feedback
router.post('/:id/feedback', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const issue = db.prepare('SELECT * FROM issues WHERE id = ?').get(id);
  if (!issue) return res.status(404).json({ error: 'Issue not found.' });

  if (issue.reporter_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only the original reporter can rate this resolution.' });
  }
  if (!['resolved', 'closed'].includes(issue.status)) {
    return res.status(400).json({ error: 'Feedback can only be submitted for resolved or closed issues.' });
  }

  const rating = Number(req.body?.rating);
  const feedback = String(req.body?.feedback || '').trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
  }

  db.prepare(`
    UPDATE issues
    SET satisfaction_rating = ?, satisfaction_feedback = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(rating, feedback, id);

  db.prepare(`
    INSERT INTO issue_activity (issue_id, actor_id, action, old_value, new_value)
    VALUES (?, ?, 'rated', NULL, ?)
  `).run(id, req.user.id, `${rating}/5 stars`);

  const updated = db.prepare(`${ISSUE_SELECT} WHERE i.id = ?`).get(id);
  res.json({ issue: formatIssueForUser(updated, req.user) });
});

export default router;
