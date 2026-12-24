import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, requireRole } from '../auth.js';
import { ANNOUNCEMENT_TYPES, ISSUE_CATEGORIES } from '../constants.js';

const router = Router();

// Announcements
router.get('/announcements', (req, res) => {
  const limit = Math.max(1, Math.min(50, Number(req.query.limit) || 30));
  const announcements = db
    .prepare(`
      SELECT a.*, u.name AS author_name, u.role AS author_role
      FROM announcements a
      JOIN users u ON u.id = a.author_id
      ORDER BY a.is_pinned DESC, a.created_at DESC
      LIMIT ?
    `)
    .all(limit);

  res.json({ announcements });
});

router.post('/announcements', requireAuth, requireRole('staff', 'admin'), (req, res) => {
  const { title, body, type = 'update', ward = 'All Wards', is_pinned = false } = req.body || {};
  if (!title || String(title).trim().length < 4) {
    return res.status(400).json({ error: 'Announcement title must be at least 4 characters.' });
  }
  if (!body || String(body).trim().length < 10) {
    return res.status(400).json({ error: 'Announcement body must be at least 10 characters.' });
  }

  const safeType = ANNOUNCEMENT_TYPES.includes(type) ? type : 'update';
  const ins = db
    .prepare(`
      INSERT INTO announcements (title, body, type, ward, author_id, is_pinned)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(String(title).trim(), String(body).trim(), safeType, String(ward).trim(), req.user.id, is_pinned ? 1 : 0);

  const created = db
    .prepare(`
      SELECT a.*, u.name AS author_name, u.role AS author_role
      FROM announcements a
      JOIN users u ON u.id = a.author_id
      WHERE a.id = ?
    `)
    .get(Number(ins.lastInsertRowid));

  res.status(201).json({ announcement: created });
});

router.delete('/announcements/:id', requireAuth, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const resDel = db.prepare('DELETE FROM announcements WHERE id = ?').run(id);
  if (resDel.changes === 0) return res.status(404).json({ error: 'Announcement not found.' });
  res.json({ deleted: true, id });
});

// Notifications
router.get('/notifications', requireAuth, (req, res) => {
  const notifications = db
    .prepare(`
      SELECT *
      FROM notifications
      WHERE user_id = ?
      ORDER BY created_at DESC, id DESC
      LIMIT 30
    `)
    .all(req.user.id);

  const unreadCount = Number(
    db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND is_read = 0').get(req.user.id).c
  );

  res.json({ notifications, unreadCount });
});

router.patch('/notifications/read-all', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

router.patch('/notifications/:id/read', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(id, req.user.id);
  res.json({ ok: true });
});

// Analytics
router.get('/analytics', (_req, res) => {
  const totals = db
    .prepare(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_count,
        SUM(CASE WHEN status = 'triaged' THEN 1 ELSE 0 END) AS triaged_count,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) AS in_progress_count,
        SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) AS resolved_count,
        SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) AS closed_count,
        SUM(CASE WHEN priority = 'critical' AND status IN ('open', 'triaged', 'in_progress') THEN 1 ELSE 0 END) AS active_critical,
        SUM(CASE WHEN status IN ('open', 'triaged', 'in_progress') AND due_date IS NOT NULL AND due_date < datetime('now') THEN 1 ELSE 0 END) AS overdue_count,
        ROUND(AVG(satisfaction_rating), 2) AS avg_rating,
        COUNT(satisfaction_rating) AS rating_count,
        ROUND(AVG(CASE WHEN resolved_at IS NOT NULL THEN (julianday(resolved_at) - julianday(created_at)) * 24 END), 1) AS avg_resolution_hours
      FROM issues
    `)
    .get();

  const totalNum = Number(totals.total || 0);
  const completedNum = Number(totals.resolved_count || 0) + Number(totals.closed_count || 0);

  const slaRow = db
    .prepare(`
      SELECT
        COUNT(*) AS resolved_total,
        SUM(CASE WHEN due_date IS NULL OR resolved_at <= due_date THEN 1 ELSE 0 END) AS on_time
      FROM issues
      WHERE resolved_at IS NOT NULL
    `)
    .get();

  const slaComplianceRate =
    Number(slaRow.resolved_total) > 0
      ? Math.round((Number(slaRow.on_time) / Number(slaRow.resolved_total)) * 100)
      : 100;

  const byStatus = [
    { key: 'open', name: 'Open', value: Number(totals.open_count || 0), color: '#EF4444' },
    { key: 'triaged', name: 'Triaged', value: Number(totals.triaged_count || 0), color: '#F59E0B' },
    { key: 'in_progress', name: 'In Progress', value: Number(totals.in_progress_count || 0), color: '#2563EB' },
    { key: 'resolved', name: 'Resolved', value: Number(totals.resolved_count || 0), color: '#059669' },
    { key: 'closed', name: 'Closed', value: Number(totals.closed_count || 0), color: '#64748B' },
  ];

  const rawByCategory = db
    .prepare(`
      SELECT category, COUNT(*) AS count,
        SUM(CASE WHEN status IN ('resolved', 'closed') THEN 1 ELSE 0 END) AS resolved
      FROM issues
      GROUP BY category
      ORDER BY count DESC
    `)
    .all();

  const byCategory = rawByCategory.map((r) => {
    const meta = ISSUE_CATEGORIES.find((c) => c.key === r.category);
    return {
      key: r.category,
      name: meta ? meta.label : r.category,
      count: Number(r.count),
      resolved: Number(r.resolved),
    };
  });

  const byPriority = db
    .prepare(`
      SELECT priority AS name, COUNT(*) AS value
      FROM issues
      GROUP BY priority
      ORDER BY CASE priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END
    `)
    .all();

  const byWard = db
    .prepare(`
      SELECT
        ward,
        COUNT(*) AS total,
        SUM(CASE WHEN status IN ('open', 'triaged', 'in_progress') THEN 1 ELSE 0 END) AS active,
        SUM(CASE WHEN status IN ('resolved', 'closed') THEN 1 ELSE 0 END) AS resolved
      FROM issues
      GROUP BY ward
      ORDER BY total DESC
    `)
    .all();

  const departmentPerformance = db
    .prepare(`
      SELECT
        d.id, d.name, d.code, d.color, d.head_name, d.sla_hours,
        COUNT(i.id) AS total,
        SUM(CASE WHEN i.status IN ('open', 'triaged', 'in_progress') THEN 1 ELSE 0 END) AS open_count,
        SUM(CASE WHEN i.status IN ('resolved', 'closed') THEN 1 ELSE 0 END) AS resolved_count,
        ROUND(AVG(CASE WHEN i.resolved_at IS NOT NULL THEN (julianday(i.resolved_at) - julianday(i.created_at)) * 24 END), 1) AS avg_hours,
        ROUND(AVG(i.satisfaction_rating), 1) AS avg_rating
      FROM departments d
      LEFT JOIN issues i ON i.department_id = d.id
      GROUP BY d.id
      ORDER BY total DESC
    `)
    .all()
    .map((d) => ({
      ...d,
      resolution_rate: Number(d.total) > 0 ? Math.round((Number(d.resolved_count) / Number(d.total)) * 100) : 0,
    }));

  // 14-day submission vs resolution trend
  const submittedRows = db
    .prepare(`
      SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS c
      FROM issues
      WHERE created_at >= datetime('now', '-27 days')
      GROUP BY day
    `)
    .all();
  const resolvedRows = db
    .prepare(`
      SELECT substr(resolved_at, 1, 10) AS day, COUNT(*) AS c
      FROM issues
      WHERE resolved_at IS NOT NULL AND resolved_at >= datetime('now', '-27 days')
      GROUP BY day
    `)
    .all();

  const subMap = Object.fromEntries(submittedRows.map((r) => [r.day, Number(r.c)]));
  const resMap = Object.fromEntries(resolvedRows.map((r) => [r.day, Number(r.c)]));

  // Build 4-week grouped bars (or daily last 14 days — 7-day rolling looks full and clean)
  const trend = [];
  for (let i = 27; i >= 0; i -= 3) {
    const start = new Date(Date.now() - (i + 2) * 86400000);
    const end = new Date(Date.now() - i * 86400000);
    let submitted = 0;
    let resolved = 0;
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const key = d.toISOString().slice(0, 10);
      submitted += subMap[key] || 0;
      resolved += resMap[key] || 0;
    }
    const label = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    trend.push({ date: label, submitted, resolved });
  }

  res.json({
    summary: {
      total: totalNum,
      open: Number(totals.open_count || 0),
      triaged: Number(totals.triaged_count || 0),
      in_progress: Number(totals.in_progress_count || 0),
      active: Number(totals.open_count || 0) + Number(totals.triaged_count || 0) + Number(totals.in_progress_count || 0),
      resolved: completedNum,
      resolution_rate: totalNum > 0 ? Math.round((completedNum / totalNum) * 100) : 0,
      active_critical: Number(totals.active_critical || 0),
      overdue_count: Number(totals.overdue_count || 0),
      avg_resolution_hours: Number(totals.avg_resolution_hours || 0),
      avg_rating: Number(totals.avg_rating || 0),
      rating_count: Number(totals.rating_count || 0),
      sla_compliance_rate: slaComplianceRate,
    },
    byStatus,
    byCategory,
    byPriority,
    byWard,
    departmentPerformance,
    trend,
  });
});

export default router;
