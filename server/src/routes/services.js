import { Router } from 'express';
import { db, generateTicketNo, runInTransaction } from '../db.js';
import { requireAuth, requireRole } from '../auth.js';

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

// Admin: create new government service with eligibility requirements
router.post('/', requireAuth, requireRole('admin'), (req, res) => {
  const b = req.body || {};
  if (!b.name || String(b.name).trim().length < 3) {
    return res.status(400).json({ error: 'Service name must be at least 3 characters.' });
  }
  if (!b.category || !String(b.category).trim()) {
    return res.status(400).json({ error: 'Service category is required.' });
  }
  const slug =
    String(b.slug || b.name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') +
    '-' +
    Math.floor(100 + Math.random() * 900);

  const normalizeList = (v) =>
    Array.isArray(v)
      ? v.map((x) => String(x).trim()).filter(Boolean)
      : typeof v === 'string'
        ? v.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
        : [];

  const minAge = b.min_age === '' || b.min_age === null || b.min_age === undefined ? null : Math.max(0, Math.min(120, Number(b.min_age)));
  const maxAge = b.max_age === '' || b.max_age === null || b.max_age === undefined ? null : Math.max(0, Math.min(120, Number(b.max_age)));
  const feeAmount = String(b.fee_amount || 'Free').trim();
  const isFree = feeAmount.toLowerCase() === 'free' || feeAmount === '0' || feeAmount === '$0' ? 1 : 0;
  const deliveryMode = ['online', 'in_person', 'hybrid'].includes(b.delivery_mode) ? b.delivery_mode : 'online';

  const ins = db
    .prepare(`
      INSERT INTO gov_services (
        slug, name, category, department_id, short_description, description,
        eligibility_json, required_docs_json, steps_json,
        min_age, max_age, age_requirement, residency_requirement, income_limit, eligibility_notes,
        processing_time, fee_amount, is_free, delivery_mode, icon, ticket_category, is_featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      slug,
      String(b.name).trim(),
      String(b.category).trim(),
      b.department_id ? Number(b.department_id) : null,
      String(b.short_description || b.description || '').trim(),
      String(b.description || b.short_description || '').trim(),
      JSON.stringify(normalizeList(b.eligibility)),
      JSON.stringify(normalizeList(b.required_docs)),
      JSON.stringify(normalizeList(b.steps)),
      Number.isNaN(minAge) ? null : minAge,
      Number.isNaN(maxAge) ? null : maxAge,
      String(b.age_requirement || '18 years or older').trim(),
      String(b.residency_requirement || 'City resident within municipal limits').trim(),
      String(b.income_limit || 'No income restriction').trim(),
      String(b.eligibility_notes || '').trim(),
      String(b.processing_time || '5–7 business days').trim(),
      feeAmount,
      isFree,
      deliveryMode,
      String(b.icon || 'file-text'),
      String(b.ticket_category || 'other'),
      b.is_featured ? 1 : 0
    );

  const created = db
    .prepare(`
      SELECT s.*, d.name AS department_name, d.code AS department_code, d.color AS department_color, d.sla_hours AS department_sla_hours, d.head_name AS department_head
      FROM gov_services s
      LEFT JOIN departments d ON d.id = s.department_id
      WHERE s.id = ?
    `)
    .get(Number(ins.lastInsertRowid));

  res.status(201).json({ service: formatService(created) });
});

// Admin: update service info, age, residency & eligibility requirements
router.patch('/:id', requireAuth, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM gov_services WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Government service not found.' });
  }

  const b = req.body || {};
  const normalizeList = (v, fallbackJson) => {
    if (v === undefined) return fallbackJson;
    const arr = Array.isArray(v)
      ? v.map((x) => String(x).trim()).filter(Boolean)
      : typeof v === 'string'
        ? v.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
        : [];
    return JSON.stringify(arr);
  };

  const nextName = b.name !== undefined && String(b.name).trim().length >= 3 ? String(b.name).trim() : existing.name;
  const nextCategory = b.category !== undefined && String(b.category).trim() ? String(b.category).trim() : existing.category;
  const nextShort = b.short_description !== undefined ? String(b.short_description).trim() : existing.short_description;
  const nextDesc = b.description !== undefined ? String(b.description).trim() : existing.description;
  const nextFee = b.fee_amount !== undefined ? String(b.fee_amount).trim() : existing.fee_amount;
  const nextIsFree = nextFee.toLowerCase() === 'free' || nextFee === '0' || nextFee === '$0' ? 1 : 0;
  const nextProc = b.processing_time !== undefined ? String(b.processing_time).trim() : existing.processing_time;
  const nextMode = b.delivery_mode && ['online', 'in_person', 'hybrid'].includes(b.delivery_mode) ? b.delivery_mode : existing.delivery_mode;

  const parseAge = (val, fallback) => {
    if (val === undefined) return fallback;
    if (val === '' || val === null) return null;
    const n = Number(val);
    return Number.isFinite(n) ? Math.max(0, Math.min(120, Math.round(n))) : fallback;
  };

  const nextMinAge = parseAge(b.min_age, existing.min_age);
  const nextMaxAge = parseAge(b.max_age, existing.max_age);
  if (nextMinAge !== null && nextMaxAge !== null && nextMinAge > nextMaxAge) {
    return res.status(400).json({ error: 'Minimum age cannot exceed maximum age.' });
  }

  const nextAgeReq = b.age_requirement !== undefined ? String(b.age_requirement).trim() : existing.age_requirement;
  const nextResidency = b.residency_requirement !== undefined ? String(b.residency_requirement).trim() : existing.residency_requirement;
  const nextIncome = b.income_limit !== undefined ? String(b.income_limit).trim() : existing.income_limit;
  const nextNotes = b.eligibility_notes !== undefined ? String(b.eligibility_notes).trim() : existing.eligibility_notes;
  const nextEligJson = normalizeList(b.eligibility, existing.eligibility_json);
  const nextDocsJson = normalizeList(b.required_docs, existing.required_docs_json);
  const nextStepsJson = normalizeList(b.steps, existing.steps_json);
  const nextDept = b.department_id !== undefined ? (b.department_id ? Number(b.department_id) : null) : existing.department_id;
  const nextFeatured = b.is_featured !== undefined ? (b.is_featured ? 1 : 0) : existing.is_featured;

  db.prepare(`
    UPDATE gov_services
    SET
      name = ?, category = ?, department_id = ?, short_description = ?, description = ?,
      eligibility_json = ?, required_docs_json = ?, steps_json = ?,
      min_age = ?, max_age = ?, age_requirement = ?, residency_requirement = ?,
      income_limit = ?, eligibility_notes = ?,
      processing_time = ?, fee_amount = ?, is_free = ?, delivery_mode = ?,
      is_featured = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    nextName, nextCategory, nextDept, nextShort, nextDesc,
    nextEligJson, nextDocsJson, nextStepsJson,
    nextMinAge, nextMaxAge, nextAgeReq, nextResidency,
    nextIncome, nextNotes,
    nextProc, nextFee, nextIsFree, nextMode,
    nextFeatured, id
  );

  const updated = db
    .prepare(`
      SELECT s.*, d.name AS department_name, d.code AS department_code, d.color AS department_color, d.sla_hours AS department_sla_hours, d.head_name AS department_head
      FROM gov_services s
      LEFT JOIN departments d ON d.id = s.department_id
      WHERE s.id = ?
    `)
    .get(id);

  res.json({ service: formatService(updated) });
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
