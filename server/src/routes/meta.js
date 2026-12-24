import { Router } from 'express';
import { db, DB_PATH } from '../db.js';
import { requireAuth, requireRole, publicUserSelect } from '../auth.js';
import { ISSUE_CATEGORIES, ISSUE_PRIORITIES, ISSUE_STATUSES, WARDS, ANNOUNCEMENT_TYPES } from '../constants.js';
import fs from 'node:fs';

const router = Router();

router.get('/health', (_req, res) => {
  let dbSizeBytes = 0;
  try {
    dbSizeBytes = fs.statSync(DB_PATH).size;
  } catch {
    dbSizeBytes = 0;
  }
  const counts = {
    issues: Number(db.prepare('SELECT COUNT(*) AS c FROM issues').get().c),
    users: Number(db.prepare('SELECT COUNT(*) AS c FROM users').get().c),
    departments: Number(db.prepare('SELECT COUNT(*) AS c FROM departments').get().c),
    announcements: Number(db.prepare('SELECT COUNT(*) AS c FROM announcements').get().c),
    comments: Number(db.prepare('SELECT COUNT(*) AS c FROM issue_comments').get().c),
  };
  res.json({
    status: 'ok',
    engine: 'node:sqlite',
    timestamp: new Date().toISOString(),
    dbSizeBytes,
    counts,
  });
});

router.get('/meta', (_req, res) => {
  const departments = db
    .prepare(`
      SELECT d.*,
        (SELECT COUNT(*) FROM issues i WHERE i.department_id = d.id) AS total_issues,
        (SELECT COUNT(*) FROM issues i WHERE i.department_id = d.id AND i.status IN ('open', 'triaged', 'in_progress')) AS open_issues,
        (SELECT COUNT(*) FROM users u WHERE u.department_id = d.id AND u.role IN ('staff', 'admin')) AS staff_count
      FROM departments d
      ORDER BY d.name ASC
    `)
    .all();

  res.json({
    departments,
    categories: ISSUE_CATEGORIES,
    priorities: ISSUE_PRIORITIES,
    statuses: ISSUE_STATUSES,
    wards: WARDS,
    announcementTypes: ANNOUNCEMENT_TYPES,
  });
});

router.get('/departments', (_req, res) => {
  const departments = db
    .prepare(`
      SELECT d.*,
        (SELECT COUNT(*) FROM issues i WHERE i.department_id = d.id) AS total_issues,
        (SELECT COUNT(*) FROM issues i WHERE i.department_id = d.id AND i.status IN ('open', 'triaged', 'in_progress')) AS open_issues,
        (SELECT COUNT(*) FROM users u WHERE u.department_id = d.id AND u.role IN ('staff', 'admin')) AS staff_count
      FROM departments d
      ORDER BY d.name ASC
    `)
    .all();
  res.json({ departments });
});

router.patch('/departments/:id', requireAuth, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const dept = db.prepare('SELECT * FROM departments WHERE id = ?').get(id);
  if (!dept) return res.status(404).json({ error: 'Department not found.' });

  const { name, head_name, sla_hours, description, color } = req.body || {};
  const nextName = name !== undefined ? String(name).trim() : dept.name;
  const nextHead = head_name !== undefined ? String(head_name).trim() : dept.head_name;
  const nextSla = sla_hours !== undefined ? Math.max(4, Math.min(720, Number(sla_hours) || dept.sla_hours)) : dept.sla_hours;
  const nextDesc = description !== undefined ? String(description).trim() : dept.description;
  const nextColor = color !== undefined ? String(color).trim() : dept.color;

  if (!nextName) return res.status(400).json({ error: 'Department name cannot be empty.' });

  db.prepare(`
    UPDATE departments
    SET name = ?, head_name = ?, sla_hours = ?, description = ?, color = ?
    WHERE id = ?
  `).run(nextName, nextHead, nextSla, nextDesc, nextColor, id);

  const updated = db.prepare('SELECT * FROM departments WHERE id = ?').get(id);
  res.json({ department: updated });
});

router.get('/users', requireAuth, requireRole('staff', 'admin'), (req, res) => {
  const { role, department_id } = req.query;
  const conditions = [];
  const params = [];

  if (role && ['citizen', 'staff', 'admin'].includes(role)) {
    conditions.push('u.role = ?');
    params.push(role);
  }
  if (role === 'assignees') {
    conditions.push("u.role IN ('staff', 'admin')");
  }
  if (department_id) {
    conditions.push('u.department_id = ?');
    params.push(Number(department_id));
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const users = db
    .prepare(`
      SELECT ${publicUserSelect('u')},
        d.name AS department_name,
        d.code AS department_code,
        (SELECT COUNT(*) FROM issues i WHERE i.reporter_id = u.id) AS reported_count,
        (SELECT COUNT(*) FROM issues i WHERE i.assigned_to = u.id AND i.status IN ('open', 'triaged', 'in_progress')) AS assigned_open_count
      FROM users u
      LEFT JOIN departments d ON d.id = u.department_id
      ${where}
      ORDER BY u.role DESC, u.name ASC
    `)
    .all(...params);

  res.json({ users });
});

router.patch('/users/:id', requireAuth, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'User not found.' });

  const { role, department_id, name } = req.body || {};
  const nextRole = role && ['citizen', 'staff', 'admin'].includes(role) ? role : existing.role;
  const nextDept = department_id !== undefined ? (department_id ? Number(department_id) : null) : existing.department_id;
  const nextName = name !== undefined && String(name).trim().length >= 2 ? String(name).trim() : existing.name;

  if (nextDept !== null) {
    const deptExists = db.prepare('SELECT id FROM departments WHERE id = ?').get(nextDept);
    if (!deptExists) return res.status(400).json({ error: 'Selected department does not exist.' });
  }

  db.prepare('UPDATE users SET role = ?, department_id = ?, name = ? WHERE id = ?').run(nextRole, nextDept, nextName, id);

  const updated = db
    .prepare(`
      SELECT ${publicUserSelect('u')}, d.name AS department_name, d.code AS department_code
      FROM users u
      LEFT JOIN departments d ON d.id = u.department_id
      WHERE u.id = ?
    `)
    .get(id);

  res.json({ user: updated });
});

export default router;
