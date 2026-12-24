import { Router } from 'express';
import { db, generateTicketNo, runInTransaction } from '../db.js';
import { requireAuth } from '../auth.js';

const router = Router();

function formatService(row) {
  let eligibility = [];
  let required_docs = [];
  let steps = [];
  try { eligibility = JSON.parse(row.eligibility_json || '[]'); } catch { eligibility = []; }
  try { required_docs = JSON.parse(row.required_docs_json || '[]'); } catch { required_docs = []; }
  try { steps = JSON.parse(row.steps_json || '[]'); } catch { steps = []; }

  const { eligibility_json: _e, required_docs_json: _d, steps_json: _s, ...rest } = row;
  return {
    ...rest,
    is_free: Boolean(row.is_free),
    is_featured: Boolean(row.is_featured),
    eligibility,
    required_docs,
    steps,
  };
}

// List available government services with search & filters
router.get('/', (req, res) => {
  const { search, category, delivery_mode, fee, department_id, sort } = req.query;
  const conditions = [];
  const params = [];

  if (search && String(search).trim()) {
    const like = `%${String(search).trim()}%`;
    conditions.push('(s.name LIKE ? OR s.short_description LIKE ? OR s.description LIKE ? OR s.category LIKE ? OR s.required_docs_json LIKE ? OR s.eligibility_json LIKE ?)');
    params.push(like, like, like, like, like, like);
  }
  if (category && category !== 'all') {
    conditions.push('s.category = ?');
    params.push(String(category));
  }
  if (delivery_mode && delivery_mode !== 'all' && ['online', 'in_person', 'hybrid'].includes(String(delivery_mode))) {
    conditions.push('s.delivery_mode = ?');
    params.push(String(delivery_mode));
  }
  if (fee === 'free') {
    conditions.push('s.is_free = 1');
  } else if (fee === 'paid') {
    conditions.push('s.is_free = 0');
  }
  if (department_id && department_id !== 'all') {
    conditions.push('s.department_id = ?');
    params.push(Number(department_id));
  }

  let orderSql = 'ORDER BY s.is_featured DESC, s.applications_count DESC, s.name ASC';
  if (sort === 'name') orderSql = 'ORDER BY s.name ASC';
  if (sort === 'popular') orderSql = 'ORDER BY s.applications_count DESC, s.name ASC';
  if (sort === 'free') orderSql = 'ORDER BY s.is_free DESC, s.name ASC';

  const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`
      SELECT s.*, d.name AS department_name, d.code AS department_code, d.color AS department_color, d.sla_hours AS department_sla_hours, d.head_name AS department_head
      FROM gov_services s
      LEFT JOIN departments d ON d.id = s.department_id
      ${whereSql}
      ${orderSql}
    `)
    .all(...params);

  const categories = db
    .prepare(`
      SELECT category, COUNT(*) AS count
      FROM gov_services
      GROUP BY category
      ORDER BY category ASC
    `)
    .all();

  res.json({
    services: rows.map(formatService),
    categories,
  });
});

// Single service detail
router.get('/:id', (req, res) => {
  const param = req.params.id;
  const isNum = /^\d+$/.test(param);
  const row = db
    .prepare(`
      SELECT s.*, d.name AS department_name, d.code AS department_code, d.color AS department_color, d.sla_hours AS department_sla_hours, d.head_name AS department_head, d.description AS department_description
      FROM gov_services s
      LEFT JOIN departments d ON d.id = s.department_id
      WHERE ${isNum ? 's.id = ?' : 's.slug = ?'}
    `)
    .get(isNum ? Number(param) : String(param));

  if (!row) {
    return res.status(404).json({ error: 'Government service not found.' });
  }

  const related = db
    .prepare(`
      SELECT s.*, d.name AS department_name, d.code AS department_code, d.color AS department_color
      FROM gov_services s
      LEFT JOIN departments d ON d.id = s.department_id
      WHERE s.category = ? AND s.id != ?
      ORDER BY s.applications_count DESC
      LIMIT 3
    `)
    .all(row.category, row.id);

  res.json({
    service: formatService(row),
    related: related.map(formatService),
  });
});

// Apply for a government service -> creates a tracked ticket in SQLite
router.post('/:id/apply', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const service = db.prepare('SELECT * FROM gov_services WHERE id = ?').get(id);
  if (!service) {
    return res.status(404).json({ error: 'Government service not found.' });
  }

  const { location_text, ward = 'Ward 2 - Civic Core', notes = '', priority = 'medium' } = req.body || {};
  if (!location_text || String(location_text).trim().length < 3) {
    return res.status(400).json({ error: 'Please provide your address or service location.' });
  }

  const dept = service.department_id
    ? db.prepare('SELECT * FROM departments WHERE id = ?').get(service.department_id)
    : db.prepare('SELECT * FROM departments ORDER BY id ASC LIMIT 1').get();

  const safePriority = ['low', 'medium', 'high', 'critical'].includes(priority) ? priority : 'medium';
  const dueDate = new Date(Date.now() + (dept?.sla_hours || 72) * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 19);

  const createdIssueId = runInTransaction(() => {
    const ticketNo = generateTicketNo();
    const desc = [
      `Service Application: ${service.name}`,
      `Category: ${service.category}`,
      `Fee: ${service.fee_amount} | Est. Processing: ${service.processing_time}`,
      '',
      notes ? `Applicant Notes:\n${String(notes).trim()}` : 'Submitted through the CivicDesk Government Services Catalog.',
    ].join('\n');

    const ins = db
      .prepare(`
        INSERT INTO issues (
          ticket_no, title, description, category, department_id, priority, status,
          reporter_id, location_text, ward, map_x, map_y, upvotes_count, due_date
        ) VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, 52, 34, 1, ?)
      `)
      .run(
        ticketNo,
        `Application: ${service.name}`,
        desc,
        service.ticket_category || 'other',
        dept.id,
        safePriority,
        req.user.id,
        String(location_text).trim(),
        String(ward).trim(),
        dueDate
      );

    const issueId = Number(ins.lastInsertRowid);
    db.prepare('INSERT INTO issue_upvotes (issue_id, user_id) VALUES (?, ?)').run(issueId, req.user.id);
    db.prepare("INSERT INTO issue_activity (issue_id, actor_id, action, old_value, new_value) VALUES (?, ?, 'created', NULL, 'open')").run(issueId, req.user.id);
    db.prepare('UPDATE gov_services SET applications_count = applications_count + 1 WHERE id = ?').run(id);

    // Notify applicant
    db.prepare(`
      INSERT INTO notifications (user_id, issue_id, title, message)
      VALUES (?, ?, ?, ?)
    `).run(req.user.id, issueId, `Application received: ${ticketNo}`, `Your request for ${service.name} has been submitted to ${dept.name}.`);

    return issueId;
  });

  const ticket = db.prepare('SELECT id, ticket_no, title, status, department_id, due_date FROM issues WHERE id = ?').get(createdIssueId);
  res.status(201).json({ ticket });
});

export default router;
