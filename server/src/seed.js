import bcrypt from 'bcryptjs';
import { db, initSchema, runInTransaction } from './db.js';
import { PRIORITY_SLA_MULTIPLIER } from './constants.js';
import { fileURLToPath } from 'node:url';

function isoDaysAgo(days, hoursOffset = 0) {
  const d = new Date(Date.now() - (days * 24 + hoursOffset) * 3600 * 1000);
  return d.toISOString().replace('T', ' ').slice(0, 19);
}

function addHours(isoStr, hours) {
  const d = new Date(isoStr.replace(' ', 'T') + 'Z');
  d.setTime(d.getTime() + hours * 3600 * 1000);
  return d.toISOString().replace('T', ' ').slice(0, 19);
}

function dateDaysFromNow(days) {
  const d = new Date(Date.now() + days * 86400000);
  return d.toISOString().slice(0, 10);
}

export function seedWorkspaceIfEmpty() {
  initSchema();

  const maya = db.prepare("SELECT id FROM users WHERE email = 'citizen@civicdesk.gov'").get();
  const marcus = db.prepare("SELECT id FROM users WHERE email = 'officer@civicdesk.gov'").get();
  const admin = db.prepare("SELECT id FROM users WHERE email = 'admin@civicdesk.gov'").get();
  if (!maya || !marcus || !admin) return false;

  let seededAny = false;

  const calCount = Number(db.prepare('SELECT COUNT(*) AS c FROM calendar_events').get().c);
  if (calCount === 0) {
    seededAny = true;
    const insertEv = db.prepare(`
      INSERT INTO calendar_events (title, description, event_type, event_date, start_time, end_time, location, ward, user_id, is_public)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertEv.run('City Council Public Hearing', 'Open floor discussion on FY2027 neighborhood road resurfacing and pedestrian safety budgets.', 'hearing', dateDaysFromNow(2), '18:00', '20:00', 'City Hall Council Chambers', 'Ward 2 - Civic Core', admin.id, 1);
    insertEv.run('Water Main Pressure Testing', 'Scheduled hydrant flushing in Northgate and Civic Core. Brief water discoloration possible.', 'maintenance', dateDaysFromNow(1), '08:00', '14:00', 'Northgate Utility Sector', 'Ward 1 - Northgate', admin.id, 1);
    insertEv.run('Oakridge Ave Asphalt Inspection', 'Engineering crew on-site to inspect pothole cluster sub-base before final repaving.', 'inspection', dateDaysFromNow(0), '10:30', '12:00', '412 Oakridge Ave', 'Ward 2 - Civic Core', marcus.id, 1);
    insertEv.run('Bulky Waste Drop-Off Weekend', 'Free drop-off for mattresses, scrap metal, e-waste, and brush with proof of residency.', 'meeting', dateDaysFromNow(4), '08:00', '16:00', 'Midtown Transfer Yard', 'Ward 5 - Midtown', admin.id, 1);
    insertEv.run('LED Streetlight Upgrade Briefing', 'Project update and resident Q&A covering Phase 2 dark-sky fixtures.', 'meeting', dateDaysFromNow(6), '17:30', '18:45', 'Eastbrook Community Center', 'Ward 3 - Eastbrook', admin.id, 1);
    insertEv.run('Small Business Permit Renewal Deadline', 'Final submission deadline for annual sidewalk cafe and signage occupancy permits.', 'deadline', dateDaysFromNow(9), '17:00', '17:00', 'Online Portal / CivicDesk', 'All Wards', admin.id, 1);
    insertEv.run('Riverside Trail Safety Walk', 'Joint walkthrough with Parks & Forestry to inspect lighting and bike lane sightlines.', 'inspection', dateDaysFromNow(11), '09:00', '11:00', 'Riverfront Trail Marker 3', 'Ward 4 - Riverside', marcus.id, 1);
    insertEv.run('Follow up on Oakridge pothole ticket', 'Check if cold-patch crew completed lane restoration.', 'deadline', dateDaysFromNow(3), '14:00', '14:30', 'Personal Reminder', 'Ward 2 - Civic Core', maya.id, 0);
  }

  const taskCount = Number(db.prepare('SELECT COUNT(*) AS c FROM tasks').get().c);
  if (taskCount === 0) {
    seededAny = true;
    const insertTask = db.prepare(`
      INSERT INTO tasks (title, notes, category, priority, status, due_date, user_id, related_ticket_no)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    // Citizen demo tasks
    insertTask.run('Upload updated photo of Oakridge pothole', 'Take a clear daytime shot after rain to help the paving crew assess depth.', 'Roads', 'high', 'pending', dateDaysFromNow(1), maya.id, 'CD-2026-1001');
    insertTask.run('Review Water Main Testing notice', 'Run cold tap for 3 minutes after Thursday hydrant flushing concludes.', 'Utilities', 'medium', 'pending', dateDaysFromNow(2), maya.id, null);
    insertTask.run('Submit neighborhood feedback on crosswalks', 'Prepare comments for next week’s City Council public hearing.', 'Civic', 'medium', 'in_progress', dateDaysFromNow(4), maya.id, null);
    insertTask.run('Rate completed sidewalk slab repair', 'Confirm ADA ramp leveling in front of Senior Community Center.', 'Follow-up', 'low', 'completed', dateDaysFromNow(-1), maya.id, 'CD-2026-1011');
    // Officer demo tasks
    insertTask.run('Dispatch signal technician to Harbor Blvd', 'Confirm cabinet fuse seal replacement with Patrol Unit 3.', 'Traffic', 'critical', 'in_progress', dateDaysFromNow(0), marcus.id, 'CD-2026-1002');
    insertTask.run('Inspect Grant St manhole depression', 'Assess road closure cones and schedule sub-base repair crew.', 'Roads', 'critical', 'pending', dateDaysFromNow(1), marcus.id, 'CD-2026-1016');
    insertTask.run('Sign off Civic Plaza sidewalk repair report', 'Attach before/after inspection photos to department archive.', 'Compliance', 'medium', 'completed', dateDaysFromNow(-2), marcus.id, 'CD-2026-1011');
    // Admin demo tasks
    insertTask.run('Approve FY2027 Roads SLA revision', 'Verify 72h target remains achievable for winter freeze periods.', 'Policy', 'high', 'in_progress', dateDaysFromNow(3), admin.id, null);
    insertTask.run('Review monthly department SLA scorecard', 'Export CSV and share highlights before Council meeting.', 'Reporting', 'medium', 'pending', dateDaysFromNow(5), admin.id, null);
  }

  const docCount = Number(db.prepare('SELECT COUNT(*) AS c FROM documents').get().c);
  if (docCount === 0) {
    seededAny = true;
    const insertDoc = db.prepare(`
      INSERT INTO documents (title, doc_type, description, file_name, file_url, file_size, mime_type, status, user_id, is_public)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertDoc.run('Citizen Service Charter 2026', 'policy', 'Official municipal service standards, department response SLAs, and citizen rights.', 'Citizen_Service_Charter_2026.pdf', null, 482300, 'application/pdf', 'verified', admin.id, 1);
    insertDoc.run('Road Occupancy & Excavation Permit', 'permit', 'Standard application for temporary lane closures, utility work, or construction staging.', 'Road_Occupancy_Permit_Form.pdf', null, 315900, 'application/pdf', 'verified', admin.id, 1);
    insertDoc.run('Annual Water Quality Report 2026', 'report', 'Verified laboratory results covering drinking water safety and hydrant testing across all wards.', 'Water_Quality_Report_2026.pdf', null, 1245000, 'application/pdf', 'verified', admin.id, 1);
    insertDoc.run('Community Park Event Permit Form', 'form', 'Required form for reserving amphitheaters, fields, or picnic shelters for 25+ attendees.', 'Park_Event_Application.pdf', null, 224800, 'application/pdf', 'verified', admin.id, 1);
    insertDoc.run('LED Streetlight Upgrade Blueprint', 'report', 'Phase 2 fixture locations, warm-white lumen specifications, and Eastbrook roll-out timeline.', 'LED_Phase2_Blueprint.pdf', null, 892400, 'application/pdf', 'verified', marcus.id, 1);
    insertDoc.run('Service Request Filing Receipt — CD-2026-1001', 'receipt', 'Official submission confirmation receipt for Oakridge Ave pothole report.', 'Receipt_CD-2026-1001.pdf', null, 98400, 'application/pdf', 'verified', maya.id, 0);
    insertDoc.run('Home Sidewalk ADA Compliance Certificate', 'certificate', 'Verification notice for completed ramp leveling at 15 Civic Plaza Walk.', 'ADA_Compliance_Cert_1011.pdf', null, 276100, 'application/pdf', 'verified', maya.id, 0);
  }

  return seededAny;
}

export function seedIfEmpty({ force = false } = {}) {
  initSchema();

  const existingCount = Number(db.prepare('SELECT COUNT(*) AS count FROM departments').get().count);
  if (existingCount > 0 && !force) {
    return seedWorkspaceIfEmpty();
  }

  runInTransaction(() => {
    if (force) {
      db.exec(`
        DELETE FROM documents;
        DELETE FROM tasks;
        DELETE FROM calendar_events;
        DELETE FROM notifications;
        DELETE FROM issue_upvotes;
        DELETE FROM issue_activity;
        DELETE FROM issue_comments;
        DELETE FROM issues;
        DELETE FROM announcements;
        DELETE FROM users;
        DELETE FROM departments;
        DELETE FROM sqlite_sequence;
      `);
    }

    const insertDept = db.prepare(`
      INSERT INTO departments (name, code, color, head_name, sla_hours, description)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const deptsData = [
      ['Roads & Infrastructure', 'ROADS', '#2563EB', 'Marcus Vance', 72, 'Potholes, sidewalk repairs, curb ramps, and road resurfacing.'],
      ['Street Lighting & Power', 'POWER', '#D97706', 'Elena Rostova', 48, 'Streetlight outages, electrical poles, and public plaza lighting.'],
      ['Water & Drainage', 'WATER', '#0284C7', 'Devon Brooks', 36, 'Water main leaks, storm drains, flooding, and hydrant service.'],
      ['Sanitation & Waste', 'SANIT', '#0D9488', 'Priya Nair', 24, 'Illegal dumping, missed collections, recycling, and noise compliance.'],
      ['Parks & Forestry', 'PARKS', '#059669', 'Liam O’Connor', 96, 'Downed limbs, playground safety, trails, and public green spaces.'],
      ['Traffic & Safety', 'TRAFF', '#DC2626', 'Hannah Kim', 24, 'Signal outages, missing signage, crosswalk visibility, and hazards.'],
    ];

    const deptIds = {};
    for (const d of deptsData) {
      const res = insertDept.run(...d);
      deptIds[d[1]] = Number(res.lastInsertRowid);
    }

    const hashCitizen = bcrypt.hashSync('citizen123', 10);
    const hashOfficer = bcrypt.hashSync('officer123', 10);
    const hashAdmin = bcrypt.hashSync('admin123', 10);

    const insertUser = db.prepare(`
      INSERT INTO users (name, email, password_hash, role, department_id, phone, neighborhood, avatar_color, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const users = [
      ['Maya Patel', 'citizen@civicdesk.gov', hashCitizen, 'citizen', null, '555-0142', 'Ward 2 - Civic Core', '#0F4C81', isoDaysAgo(42)],
      ['Jordan Reyes', 'jordan@civicdesk.gov', hashCitizen, 'citizen', null, '555-0188', 'Ward 4 - Riverside', '#0D9488', isoDaysAgo(35)],
      ['Sofia Chen', 'sofia@civicdesk.gov', hashCitizen, 'citizen', null, '555-0164', 'Ward 1 - Northgate', '#4F46E5', isoDaysAgo(29)],
      ['Officer Marcus Vance', 'officer@civicdesk.gov', hashOfficer, 'staff', deptIds.ROADS, '555-0201', 'Ward 2 - Civic Core', '#2563EB', isoDaysAgo(60)],
      ['Officer Priya Nair', 'priya@civicdesk.gov', hashOfficer, 'staff', deptIds.SANIT, '555-0204', 'Ward 5 - Midtown', '#0D9488', isoDaysAgo(58)],
      ['Director Claire Bennett', 'admin@civicdesk.gov', hashAdmin, 'admin', deptIds.ROADS, '555-0100', 'Ward 2 - Civic Core', '#1E293B', isoDaysAgo(90)],
    ];

    const userIds = users.map((u) => Number(insertUser.run(...u).lastInsertRowid));
    const [mayaId, jordanId, sofiaId, marcusId, priyaId, adminId] = userIds;

    const deptSlaMap = Object.fromEntries(deptsData.map((d) => [d[1], d[4]]));

    const seedIssues = [
      {
        title: 'Deep pothole cluster on Oakridge Ave',
        desc: 'Three consecutive deep potholes in the southbound lane just north of 4th Street intersection. Cars are swerving into the bike lane to avoid rim damage.',
        category: 'roads', dept: 'ROADS', priority: 'high', status: 'in_progress',
        reporter: mayaId, assignee: marcusId, location: '412 Oakridge Ave (near 4th St)',
        ward: 'Ward 2 - Civic Core', x: 58, y: 27, daysAgo: 2, resolvedDaysAgo: null,
        rating: null, feedback: null,
      },
      {
        title: 'Traffic signal stuck on flashing red',
        desc: 'Signal controller at Harbor Blvd & Riverfront Dr has been stuck flashing red since 6:30 AM, causing heavy backup during school drop-off.',
        category: 'traffic', dept: 'TRAFF', priority: 'critical', status: 'triaged',
        reporter: jordanId, assignee: marcusId, location: 'Harbor Blvd & Riverfront Dr',
        ward: 'Ward 4 - Riverside', x: 24, y: 66, daysAgo: 0, resolvedDaysAgo: null,
        rating: null, feedback: null,
      },
      {
        title: 'Five streetlights out along Elmwood Path',
        desc: 'The pedestrian walkway behind Northgate Library is completely dark after sunset. Poles #14 through #18 are unlit.',
        category: 'lighting', dept: 'POWER', priority: 'high', status: 'open',
        reporter: sofiaId, assignee: null, location: 'Elmwood Pedestrian Path, Poles 14–18',
        ward: 'Ward 1 - Northgate', x: 26, y: 24, daysAgo: 1, resolvedDaysAgo: null,
        rating: null, feedback: null,
      },
      {
        title: 'Storm drain clogged causing street flooding',
        desc: 'After last night’s rain, water pooled across half the crosswalk at Mercer & 9th. Leaves and construction grit are completely blocking the grate.',
        category: 'water', dept: 'WATER', priority: 'high', status: 'in_progress',
        reporter: mayaId, assignee: priyaId, location: 'Mercer St & 9th Ave',
        ward: 'Ward 5 - Midtown', x: 52, y: 68, daysAgo: 1, resolvedDaysAgo: null,
        rating: null, feedback: null,
      },
      {
        title: 'Missed recycling pickup on Cedar Court',
        desc: 'Entire cul-de-sac on Cedar Court was skipped during Tuesday morning collection. Bins have been out for 36 hours.',
        category: 'sanitation', dept: 'SANIT', priority: 'medium', status: 'resolved',
        reporter: jordanId, assignee: priyaId, location: '100–124 Cedar Court',
        ward: 'Ward 4 - Riverside', x: 18, y: 79, daysAgo: 9, resolvedDaysAgo: 8.4,
        rating: 5, feedback: 'Crew came out the very next morning and cleared every bin. Thanks!',
      },
      {
        title: 'Cracked swing seat in Southpark Playground',
        desc: 'The toddler bucket swing on the west bay has a torn rubber strap and exposed chain edge. Unsafe for children.',
        category: 'parks', dept: 'PARKS', priority: 'high', status: 'triaged',
        reporter: sofiaId, assignee: marcusId, location: 'Southpark Family Playground (West Bay)',
        ward: 'Ward 6 - Southpark', x: 81, y: 69, daysAgo: 1, resolvedDaysAgo: null,
        rating: null, feedback: null,
      },
      {
        title: 'Illegal mattress & debris dumping in alley',
        desc: 'Two old mattresses, broken shelving, and contractor bags dumped behind the retail strip on Beacon Rd.',
        category: 'sanitation', dept: 'SANIT', priority: 'medium', status: 'open',
        reporter: mayaId, assignee: null, location: 'Alley behind 220 Beacon Rd',
        ward: 'Ward 3 - Eastbrook', x: 83, y: 29, daysAgo: 0.5, resolvedDaysAgo: null,
        rating: null, feedback: null,
      },
      {
        title: 'Leaking fire hydrant flooding curb',
        desc: 'Steady stream of clear water escaping from the hydrant valve cap and running down into the bus stop cutout.',
        category: 'water', dept: 'WATER', priority: 'critical', status: 'in_progress',
        reporter: sofiaId, assignee: marcusId, location: '88 Highland Blvd (Bus Stop #22)',
        ward: 'Ward 1 - Northgate', x: 37, y: 34, daysAgo: 0.2, resolvedDaysAgo: null,
        rating: null, feedback: null,
      },
      {
        title: 'Faded school zone crosswalk markings',
        desc: 'Zebra stripes outside Brookside Elementary are barely visible in morning glare. Drivers rarely slow down.',
        category: 'traffic', dept: 'TRAFF', priority: 'high', status: 'open',
        reporter: jordanId, assignee: null, location: 'Brookside Elementary, Maple St',
        ward: 'Ward 3 - Eastbrook', x: 79, y: 19, daysAgo: 2, resolvedDaysAgo: null,
        rating: null, feedback: null,
      },
      {
        title: 'Overgrown branches obscuring stop sign',
        desc: 'Low-hanging sycamore limb completely covers the northbound stop sign at Pine & 7th.',
        category: 'parks', dept: 'PARKS', priority: 'medium', status: 'resolved',
        reporter: mayaId, assignee: priyaId, location: 'Pine St & 7th Ave',
        ward: 'Ward 5 - Midtown', x: 61, y: 58, daysAgo: 12, resolvedDaysAgo: 9,
        rating: 4, feedback: 'Sign is clearly visible now, neat pruning job.',
      },
      {
        title: 'Broken sidewalk slab creating trip hazard',
        desc: 'Tree roots lifted concrete slab by ~3 inches directly in front of the senior community center entrance.',
        category: 'roads', dept: 'ROADS', priority: 'high', status: 'resolved',
        reporter: sofiaId, assignee: marcusId, location: '15 Civic Plaza Walk',
        ward: 'Ward 2 - Civic Core', x: 64, y: 39, daysAgo: 16, resolvedDaysAgo: 14.8,
        rating: 5, feedback: 'Grinding and ramp leveling looks great and very safe now.',
      },
      {
        title: 'After-hours construction noise past 10 PM',
        desc: 'Concrete saws and generator running continuously until 11:45 PM at the commercial lot near Union Sq.',
        category: 'noise', dept: 'SANIT', priority: 'low', status: 'closed',
        reporter: jordanId, assignee: priyaId, location: '305 Union Square',
        ward: 'Ward 5 - Midtown', x: 47, y: 81, daysAgo: 21, resolvedDaysAgo: 20,
        rating: 4, feedback: 'Inspector issued a warning and quiet hours resumed.',
      },
      {
        title: 'Flickering plaza bollard lights near City Hall',
        desc: 'Six solar bollard lamps along the west promenade flicker rapidly every evening between 7 and 10 PM.',
        category: 'lighting', dept: 'POWER', priority: 'low', status: 'resolved',
        reporter: mayaId, assignee: marcusId, location: 'City Hall West Promenade',
        ward: 'Ward 2 - Civic Core', x: 54, y: 18, daysAgo: 18, resolvedDaysAgo: 15.5,
        rating: 5, feedback: 'Clean repair, walkway feels much more welcoming.',
      },
      {
        title: 'Downed oak limb blocking bike lane',
        desc: 'Windstorm snapped a heavy branch into the eastbound bike lane near Riverside Boat Ramp.',
        category: 'parks', dept: 'PARKS', priority: 'medium', status: 'in_progress',
        reporter: jordanId, assignee: priyaId, location: 'Riverfront Trail, Marker 3.2',
        ward: 'Ward 4 - Riverside', x: 32, y: 58, daysAgo: 2, resolvedDaysAgo: null,
        rating: null, feedback: null,
      },
      {
        title: 'Missing street name blade on Linden Ct',
        desc: 'Metal street blade sheared off the pole during last week’s storm; delivery drivers and EMTs miss the turn.',
        category: 'traffic', dept: 'TRAFF', priority: 'medium', status: 'triaged',
        reporter: sofiaId, assignee: marcusId, location: 'Linden Ct & Parkside Dr',
        ward: 'Ward 6 - Southpark', x: 75, y: 82, daysAgo: 2, resolvedDaysAgo: null,
        rating: null, feedback: null,
      },
      {
        title: 'Sinkhole depression forming around manhole',
        desc: 'Asphalt is sinking about 4 inches in a ring around the center manhole cover on Grant St.',
        category: 'roads', dept: 'ROADS', priority: 'critical', status: 'open',
        reporter: mayaId, assignee: null, location: '620 Grant St',
        ward: 'Ward 1 - Northgate', x: 18, y: 40, daysAgo: 0.3, resolvedDaysAgo: null,
        rating: null, feedback: null,
      },
      {
        title: 'Overflowing park trash receptacles',
        desc: 'Weekend concert left all four bins by the amphitheater overflowing with litter blowing toward the creek.',
        category: 'sanitation', dept: 'SANIT', priority: 'medium', status: 'resolved',
        reporter: jordanId, assignee: priyaId, location: 'Southpark Amphitheater',
        ward: 'Ward 6 - Southpark', x: 86, y: 59, daysAgo: 14, resolvedDaysAgo: 13.3,
        rating: 5, feedback: 'Super fast turnaround on Monday morning!',
      },
      {
        title: 'Minor water main seepage under sidewalk',
        desc: 'Persistent damp patch and bubbling seam between curb stones even after three dry days.',
        category: 'water', dept: 'WATER', priority: 'medium', status: 'closed',
        reporter: sofiaId, assignee: marcusId, location: '45 Eastbrook Terrace',
        ward: 'Ward 3 - Eastbrook', x: 86, y: 41, daysAgo: 25, resolvedDaysAgo: 23.8,
        rating: 4, feedback: 'Fixed the service saddle leak without shutting off the block.',
      },
    ];

    const insertIssue = db.prepare(`
      INSERT INTO issues (
        ticket_no, title, description, category, department_id, priority, status,
        reporter_id, assigned_to, location_text, ward, map_x, map_y,
        upvotes_count, due_date, resolved_at, satisfaction_rating, satisfaction_feedback,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertUpvote = db.prepare(`
      INSERT OR IGNORE INTO issue_upvotes (issue_id, user_id, created_at) VALUES (?, ?, ?)
    `);

    const insertComment = db.prepare(`
      INSERT INTO issue_comments (issue_id, user_id, body, is_internal, created_at) VALUES (?, ?, ?, ?, ?)
    `);

    const insertActivity = db.prepare(`
      INSERT INTO issue_activity (issue_id, actor_id, action, old_value, new_value, created_at) VALUES (?, ?, ?, ?, ?, ?)
    `);

    const year = new Date().getFullYear();
    const issueIds = [];

    seedIssues.forEach((item, idx) => {
      const createdAt = isoDaysAgo(item.daysAgo, (idx % 5) * 2);
      const slaHours = Math.round(deptSlaMap[item.dept] * PRIORITY_SLA_MULTIPLIER[item.priority]);
      const dueDate = addHours(createdAt, slaHours);
      const resolvedAt = item.resolvedDaysAgo !== null ? isoDaysAgo(item.resolvedDaysAgo, 1) : null;
      const updatedAt = resolvedAt || isoDaysAgo(Math.max(0, item.daysAgo - 1), 1);
      const ticketNo = `CD-${year}-${1001 + idx}`;

      const voters = userIds.filter((_, uIdx) => (idx + uIdx) % 2 === 0 || (item.priority === 'critical' && uIdx < 5));
      const res = insertIssue.run(
        ticketNo, item.title, item.desc, item.category, deptIds[item.dept], item.priority, item.status,
        item.reporter, item.assignee, item.location, item.ward, item.x, item.y,
        voters.length, dueDate, resolvedAt, item.rating, item.feedback, createdAt, updatedAt
      );
      const issueId = Number(res.lastInsertRowid);
      issueIds.push(issueId);

      for (const voterId of voters) {
        insertUpvote.run(issueId, voterId, createdAt);
      }

      insertActivity.run(issueId, item.reporter, 'created', null, 'open', createdAt);

      if (item.status !== 'open') {
        insertActivity.run(issueId, adminId, 'status_changed', 'open', 'triaged', addHours(createdAt, 4));
      }
      if (item.assignee) {
        const assigneeName = item.assignee === marcusId ? 'Officer Marcus Vance' : 'Officer Priya Nair';
        insertActivity.run(issueId, adminId, 'assigned', 'Unassigned', assigneeName, addHours(createdAt, 5));
      }
      if (['in_progress', 'resolved', 'closed'].includes(item.status)) {
        insertActivity.run(issueId, item.assignee || marcusId, 'status_changed', 'triaged', 'in_progress', addHours(createdAt, 10));
      }
      if (['resolved', 'closed'].includes(item.status) && resolvedAt) {
        insertActivity.run(issueId, item.assignee || marcusId, 'status_changed', 'in_progress', 'resolved', resolvedAt);
      }
      if (item.status === 'closed' && resolvedAt) {
        insertActivity.run(issueId, adminId, 'status_changed', 'resolved', 'closed', addHours(resolvedAt, 24));
      }
    });

    // Realistic comments (public + internal staff notes)
    insertComment.run(issueIds[0], marcusId, 'Crews have placed cones around the lane and cold-patch repair is scheduled for tomorrow between 9 AM and 2 PM.', 0, isoDaysAgo(2, 4));
    insertComment.run(issueIds[0], mayaId, 'Thank you! Cones are already making the morning commute safer.', 0, isoDaysAgo(1, 18));
    insertComment.run(issueIds[0], marcusId, 'Internal: Requested full mill-and-fill quote from paving vendor if sub-base damage extends past 4m.', 1, isoDaysAgo(1, 6));
    insertComment.run(issueIds[1], marcusId, 'Signal technician dispatched. Temporary 4-way stop signage requested from Patrol Unit 3.', 0, isoDaysAgo(0, 8));
    insertComment.run(issueIds[1], adminId, 'Internal: Cabinet fuse box had moisture ingress last quarter; replace weather seal while open.', 1, isoDaysAgo(0, 6));
    insertComment.run(issueIds[3], priyaId, 'Jet-vac truck cleared the main grate debris. Monitoring water levels ahead of tonight’s forecast.', 0, isoDaysAgo(1, 3));
    insertComment.run(issueIds[7], marcusId, 'Water Ops crew is en route to isolate the auxiliary valve and inspect the hydrant barrel.', 0, isoDaysAgo(0, 5));
    insertComment.run(issueIds[10], marcusId, 'Replaced the damaged panel and ground down the adjacent lip for ADA compliance.', 0, isoDaysAgo(11, 2));

    // Civic announcements
    const insertAnnouncement = db.prepare(`
      INSERT INTO announcements (title, body, type, ward, author_id, is_pinned, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    insertAnnouncement.run(
      'Water Main Pressure Testing — Northgate & Civic Core',
      'Scheduled hydrant flushing and pressure testing will run Thursday 8:00 AM–2:00 PM. Residents may notice temporary discoloration; run cold taps for 2–3 minutes to clear.',
      'maintenance', 'Ward 1 - Northgate', adminId, 1, isoDaysAgo(1)
    );
    insertAnnouncement.run(
      'Emergency Traffic Advisory: Harbor Blvd Signal Repair',
      'Expect minor delays at Harbor Blvd & Riverfront Dr while crews replace the signal controller cabinet. Police are assisting during peak hours.',
      'emergency', 'Ward 4 - Riverside', marcusId, 1, isoDaysAgo(0, 9)
    );
    insertAnnouncement.run(
      'Spring Bulky Waste Drop-Off Weekend',
      'Bring mattresses, scrap metal, e-waste, and brush free of charge to the Midtown Transfer Yard this Saturday and Sunday from 8 AM to 4 PM with proof of residency.',
      'update', 'All Wards', priyaId, 0, isoDaysAgo(3)
    );
    insertAnnouncement.run(
      'LED Streetlight Upgrade Phase 2 Underway',
      'Over 140 legacy sodium fixtures across Eastbrook and Southpark are being upgraded to warm-white dark-sky compliant LEDs through next month.',
      'advisory', 'Ward 3 - Eastbrook', adminId, 0, isoDaysAgo(6)
    );

    // Notifications for demo accounts
    const insertNotif = db.prepare(`
      INSERT INTO notifications (user_id, issue_id, title, message, is_read, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    insertNotif.run(mayaId, issueIds[0], 'Crew update on CD-2026-1001', 'Officer Marcus Vance commented on "Deep pothole cluster on Oakridge Ave".', 0, isoDaysAgo(2, 4));
    insertNotif.run(mayaId, issueIds[3], 'Issue moved to In Progress', 'Storm drain clogged causing street flooding is now actively being worked on.', 0, isoDaysAgo(1, 3));
    insertNotif.run(mayaId, issueIds[10], 'Ticket resolved', 'Broken sidewalk slab creating trip hazard has been marked resolved.', 1, isoDaysAgo(11, 2));
    insertNotif.run(marcusId, issueIds[1], 'Critical ticket assigned', 'Traffic signal stuck on flashing red (Harbor Blvd) needs immediate action.', 0, isoDaysAgo(0, 8));
    insertNotif.run(marcusId, issueIds[7], 'New critical water leak', 'Leaking fire hydrant flooding curb was assigned to your queue.', 0, isoDaysAgo(0, 5));
    insertNotif.run(adminId, issueIds[15], 'New critical road hazard', 'Sinkhole depression forming around manhole on Grant St is awaiting triage.', 0, isoDaysAgo(0, 12));
  });

  seedWorkspaceIfEmpty();
  return true;
}

// Allow direct execution: node server/src/seed.js [--force]
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const force = process.argv.includes('--force');
  const didSeed = seedIfEmpty({ force });
  console.log(didSeed ? (force ? 'Database re-seeded successfully.' : 'Database seeded successfully.') : 'Database already contains data (use --force to reset).');
}
