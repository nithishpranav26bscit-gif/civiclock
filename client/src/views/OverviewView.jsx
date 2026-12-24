import React from 'react';
import {
  Briefcase,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Calendar,
  ArrowRight,
  Megaphone,
  ShieldCheck,
  ThumbsUp,
  MapPin,
  CheckSquare,
  Square,
  FolderOpen,
  MessageSquare,
  Activity,
  Database,
  RefreshCw,
  LogIn,
  Lock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { StatusBadge, PriorityBadge, SlaBadge, Avatar } from '../components/Badges.jsx';
import { timeAgo, formatActivityLabel } from '../utils/format.js';
import { useAuth } from '../context/AuthContext.jsx';

const EVENT_COLORS = {
  meeting: { label: 'Meeting', bg: 'var(--accent-soft)', fg: 'var(--accent-strong)', bar: '#145DA0' },
  hearing: { label: 'Hearing', bg: 'var(--status-progress-bg)', fg: 'var(--status-progress-fg)', bar: '#1D4ED8' },
  maintenance: { label: 'Maintenance', bg: 'var(--status-triaged-bg)', fg: 'var(--status-triaged-fg)', bar: '#D97706' },
  inspection: { label: 'Inspection', bg: 'var(--status-resolved-bg)', fg: 'var(--status-resolved-fg)', bar: '#059669' },
  deadline: { label: 'Deadline', bg: 'var(--status-open-bg)', fg: 'var(--status-open-fg)', bar: '#DC2626' },
};

function formatShortDate(dateStr) {
  if (!dateStr) return { mon: '', day: '' };
  const d = new Date(`${dateStr}T12:00:00`);
  return {
    mon: d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
    day: String(d.getDate()).padStart(2, '0'),
  };
}

export default function OverviewView({
  dashboard,
  dashboardLoading,
  analytics,
  announcements,
  onRefreshDashboard,
  onToggleTask,
  onOpenReport,
  onNavigate,
  onSelectIssue,
  onGoLogin,
  onFilterByDepartment,
}) {
  const { user } = useAuth();
  const act = dashboard?.activitySummary || {};
  const taskStats = act.tasks || { pending: 0, in_progress: 0, completed: 0, total: 0, isPersonal: false };
  const servicesSummary = dashboard?.servicesSummary || [];
  const recentServices = dashboard?.recentServices || [];
  const upcomingMeetings = dashboard?.upcomingMeetings || [];
  const pendingTasks = dashboard?.pendingTasks || [];
  const completedTasks = dashboard?.completedTasks || [];
  const recentActivity = dashboard?.recentActivity || [];
  const pinnedAlert = announcements?.find((a) => a.is_pinned) || announcements?.[0];

  const openTaskCount = (taskStats.pending || 0) + (taskStats.in_progress || 0);
  const taskCompletionRate = taskStats.total > 0 ? Math.round((taskStats.completed / taskStats.total) * 100) : 0;

  return (
    <div>
      {/* Official Blue & White Government Hero Banner */}
      <section className="hero-banner">
        <div>
          <div className="hero-eyebrow">
            <ShieldCheck size={14} />
            Official Municipal Operations Dashboard
          </div>
          <h1 className="hero-title">
            {user ? `Good day, ${user.name}` : 'CivicDesk Executive Dashboard'}
          </h1>
          <p className="hero-subtitle">
            Live snapshot of municipal services, upcoming council meetings, pending &amp; completed tasks, and department activity pulled directly from SQLite.
          </p>
          <div className="db-sync-pill">
            <Database size={12} />
            <span>
              Connected to SQLite
              {dashboard?.syncedAt
                ? ` · Synced ${new Date(dashboard.syncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                : ''}
            </span>
          </div>
        </div>
        <div className="hero-actions">
          <button className="btn btn-outline-white btn-sm" onClick={onRefreshDashboard} disabled={dashboardLoading}>
            <RefreshCw size={14} className={dashboardLoading ? 'spin-icon' : ''} />
            Sync Now
          </button>
          <button className="btn btn-white" onClick={onOpenReport}>
            <Plus size={16} />
            New Service Request
          </button>
        </div>
      </section>

      {/* Pinned City Advisory */}
      {pinnedAlert && (
        <div className={`alert-strip ${pinnedAlert.type}`}>
          <Megaphone
            size={18}
            color={
              pinnedAlert.type === 'emergency'
                ? '#DC2626'
                : pinnedAlert.type === 'maintenance'
                  ? '#D97706'
                  : 'var(--accent)'
            }
            style={{ flexShrink: 0 }}
          />
          <div className="alert-strip-content">
            <div className="alert-strip-title">{pinnedAlert.title}</div>
            <div className="alert-strip-body">{pinnedAlert.body}</div>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('updates')}>
            All Notices
          </button>
        </div>
      )}

      {/* Activity Summary Cards (Connected to SQLite) */}
      <div className="dash-section-head">
        <h2>Activity Summary</h2>
        <span className="dash-section-meta">Live counts from CivicDesk database</span>
      </div>
      <section className="activity-summary-grid">
        <button className="kpi-card clickable-card" onClick={() => onNavigate('issues')}>
          <div className="kpi-top">
            <span className="kpi-label">Active Services</span>
            <div className="kpi-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
              <Briefcase size={18} />
            </div>
          </div>
          <div className="kpi-value">{act.activeServices ?? '—'}</div>
          <div className="kpi-meta">
            <span>{act.openServices ?? 0} open · {act.inProgressServices ?? 0} in progress</span>
          </div>
        </button>

        <button className="kpi-card clickable-card" style={{ borderTopColor: '#1D4ED8' }} onClick={() => onNavigate('calendar')}>
          <div className="kpi-top">
            <span className="kpi-label">Upcoming Meetings</span>
            <div className="kpi-icon" style={{ background: 'var(--status-progress-bg)', color: 'var(--status-progress-fg)' }}>
              <Calendar size={18} />
            </div>
          </div>
          <div className="kpi-value">{act.upcomingMeetingsCount ?? '—'}</div>
          <div className="kpi-meta">
            <span>Hearings, briefings &amp; inspections</span>
          </div>
        </button>

        <button className="kpi-card clickable-card" style={{ borderTopColor: '#D97706' }} onClick={() => onNavigate('tasks')}>
          <div className="kpi-top">
            <span className="kpi-label">Pending Tasks</span>
            <div className="kpi-icon" style={{ background: 'var(--status-triaged-bg)', color: 'var(--status-triaged-fg)' }}>
              <Clock size={18} />
            </div>
          </div>
          <div className="kpi-value">{openTaskCount}</div>
          <div className="kpi-meta">
            <span>{taskStats.isPersonal ? 'Your open items' : 'Total civic queue'}</span>
          </div>
        </button>

        <button className="kpi-card clickable-card" style={{ borderTopColor: '#059669' }} onClick={() => onNavigate('tasks')}>
          <div className="kpi-top">
            <span className="kpi-label">Completed Tasks</span>
            <div className="kpi-icon" style={{ background: 'var(--status-resolved-bg)', color: 'var(--status-resolved-fg)' }}>
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className="kpi-value">{taskStats.completed ?? 0}</div>
          <div className="kpi-meta">
            <span>{taskCompletionRate}% completion rate</span>
          </div>
        </button>

        <button className="kpi-card clickable-card" style={{ borderTopColor: '#DC2626' }} onClick={() => onNavigate('issues')}>
          <div className="kpi-top">
            <span className="kpi-label">Critical Alerts</span>
            <div className="kpi-icon" style={{ background: 'var(--status-open-bg)', color: 'var(--status-open-fg)' }}>
              <AlertTriangle size={18} />
            </div>
          </div>
          <div className="kpi-value">{act.criticalActive ?? 0}</div>
          <div className="kpi-meta">
            <span>{act.slaComplianceRate ?? 100}% SLA compliance</span>
          </div>
        </button>

        <button className="kpi-card clickable-card" style={{ borderTopColor: '#0284C7' }} onClick={() => onNavigate('documents')}>
          <div className="kpi-top">
            <span className="kpi-label">Documents &amp; Forms</span>
            <div className="kpi-icon" style={{ background: 'var(--prio-medium-bg)', color: 'var(--prio-medium-fg)' }}>
              <FolderOpen size={18} />
            </div>
          </div>
          <div className="kpi-value">{act.documentsCount ?? 0}</div>
          <div className="kpi-meta">
            <span>{act.commentsCount ?? 0} public updates logged</span>
          </div>
        </button>
      </section>

      {/* SERVICES & UPCOMING MEETINGS */}
      <section className="overview-grid">
        {/* Municipal Services Directory & Live Counts */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Municipal Services</h3>
              <p className="card-sub">Live ticket volume by city department</p>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('issues')}>
              All Services <ArrowRight size={14} />
            </button>
          </div>
          <div className="card-body">
            <div className="dept-mini-grid">
              {servicesSummary.map((dept) => {
                const total = Number(dept.total_requests || 0);
                const resolved = Number(dept.resolved_requests || 0);
                const pct = total > 0 ? Math.round((resolved / total) * 100) : 0;
                return (
                  <button
                    key={dept.id}
                    type="button"
                    className="dept-mini-card"
                    onClick={() => onFilterByDepartment?.(String(dept.id))}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 13 }}>
                        <span style={{ width: 9, height: 9, borderRadius: 3, background: dept.color }} />
                        {dept.name}
                      </span>
                      <span className="ticket-code">{dept.active_requests} active</span>
                    </div>
                    <div className="progress-track" style={{ height: 6, marginTop: 9 }}>
                      <div className="progress-fill" style={{ width: `${pct}%`, background: dept.color }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-muted)', marginTop: 6 }}>
                      <span>{resolved}/{total} resolved ({pct}%)</span>
                      <span>SLA {dept.sla_hours}h</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Upcoming Meetings & Civic Events */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Upcoming Meetings</h3>
              <p className="card-sub">Next scheduled sessions &amp; maintenance</p>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('calendar')}>
              Calendar <ArrowRight size={14} />
            </button>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            {upcomingMeetings.length === 0 ? (
              <div className="empty-state" style={{ padding: '28px 12px' }}>
                <Calendar size={24} color="var(--text-muted)" />
                <span>No upcoming meetings scheduled.</span>
              </div>
            ) : (
              upcomingMeetings.slice(0, 5).map((ev) => {
                const { mon, day } = formatShortDate(ev.event_date);
                const metaEv = EVENT_COLORS[ev.event_type] || EVENT_COLORS.meeting;
                return (
                  <div key={ev.id} className="meeting-row" onClick={() => onNavigate('calendar')}>
                    <div className="meeting-date-box" style={{ borderTopColor: metaEv.bar }}>
                      <span className="meeting-mon">{mon}</span>
                      <span className="meeting-day">{day}</span>
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 2 }}>
                        <span className="badge" style={{ background: metaEv.bg, color: metaEv.fg, fontSize: 10.5, padding: '1px 7px' }}>
                          {metaEv.label}
                        </span>
                        <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {ev.start_time}{ev.end_time ? `–${ev.end_time}` : ''}
                        </span>
                      </div>
                      <div className="meeting-title">{ev.title}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                        <MapPin size={11} /> {ev.location || ev.ward}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* PENDING & COMPLETED TASKS */}
      <section className="card" style={{ marginBottom: 22 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title">Tasks Tracker — Pending &amp; Completed</h3>
            <p className="card-sub">
              {user
                ? 'Your personal tasks synced with SQLite. Check off items right from the dashboard.'
                : 'Sign in to manage and check off your personal civic tasks.'}
            </p>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('tasks')}>
            Manage Tasks <ArrowRight size={14} />
          </button>
        </div>
        <div className="card-body">
          {!user ? (
            <div className="dash-auth-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div className="service-icon-box"><Lock size={20} /></div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14.5 }}>
                    {openTaskCount} pending &amp; {taskStats.completed} completed tasks recorded in database
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                    Sign in to view your private checklist, toggle task statuses, and add follow-up reminders.
                  </div>
                </div>
              </div>
              <button className="btn btn-primary btn-sm" onClick={onGoLogin}>
                <LogIn size={14} /> Sign In to View Tasks
              </button>
            </div>
          ) : (
            <div className="tasks-split-grid">
              {/* Pending Column */}
              <div className="tasks-split-col">
                <div className="tasks-split-head">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 13.5 }}>
                    <Clock size={15} color="#D97706" />
                    Pending &amp; In Progress
                  </span>
                  <span className="kanban-count">{openTaskCount}</span>
                </div>
                {pendingTasks.length === 0 ? (
                  <div style={{ padding: '18px 8px', textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
                    All caught up! No pending tasks.
                  </div>
                ) : (
                  pendingTasks.map((t) => (
                    <div key={t.id} className="dash-task-item">
                      <button
                        type="button"
                        className="task-check-btn"
                        onClick={() => onToggleTask?.(t)}
                        aria-label={`Mark ${t.title} completed`}
                      >
                        <Square size={18} color="var(--accent)" />
                      </button>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 13.5 }}>{t.title}</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4, alignItems: 'center' }}>
                          <PriorityBadge priority={t.priority} />
                          {t.status === 'in_progress' && (
                            <span className="badge" style={{ background: 'var(--status-progress-bg)', color: 'var(--status-progress-fg)' }}>
                              In Progress
                            </span>
                          )}
                          {t.due_date && (
                            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Due {t.due_date}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Completed Column */}
              <div className="tasks-split-col completed-col">
                <div className="tasks-split-head">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 13.5 }}>
                    <CheckCircle2 size={15} color="#059669" />
                    Completed Tasks
                  </span>
                  <span className="kanban-count" style={{ background: 'var(--status-resolved-bg)', color: 'var(--status-resolved-fg)' }}>
                    {taskStats.completed}
                  </span>
                </div>
                {completedTasks.length === 0 ? (
                  <div style={{ padding: '18px 8px', textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
                    Completed items will appear here.
                  </div>
                ) : (
                  completedTasks.map((t) => (
                    <div key={t.id} className="dash-task-item done">
                      <button
                        type="button"
                        className="task-check-btn"
                        onClick={() => onToggleTask?.(t)}
                        aria-label={`Reopen ${t.title}`}
                      >
                        <CheckSquare size={18} color="#059669" />
                      </button>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 13.5, textDecoration: 'line-through', opacity: 0.72 }}>
                          {t.title}
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4, alignItems: 'center' }}>
                          <span className="badge" style={{ background: 'var(--status-resolved-bg)', color: 'var(--status-resolved-fg)' }}>
                            Done
                          </span>
                          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{t.category}</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ANALYTICS & RECENT ACTIVITY */}
      <section className="overview-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">30-Day Service Request Trend</h3>
              <p className="card-sub">Submitted vs. resolved municipal tickets</p>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('analytics')}>
              Full Analytics <ArrowRight size={14} />
            </button>
          </div>
          <div className="card-body" style={{ height: 270 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics?.trend || []}>
                <defs>
                  <linearGradient id="civicBlue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#145DA0" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#145DA0" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="civicGreen" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="date" tick={{ fontSize: 11.5, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11.5, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    fontSize: 12.5,
                  }}
                />
                <Area type="monotone" dataKey="submitted" name="Submitted" stroke="#145DA0" strokeWidth={2.4} fill="url(#civicBlue)" />
                <Area type="monotone" dataKey="resolved" name="Resolved" stroke="#059669" strokeWidth={2.2} fill="url(#civicGreen)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Live Database Activity Feed */}
        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Activity size={17} color="var(--accent)" />
              <div>
                <h3 className="card-title">Recent Activity Feed</h3>
                <p className="card-sub">Latest database audit trail updates</p>
              </div>
            </div>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            {recentActivity.length === 0 ? (
              <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                No activity logged yet.
              </div>
            ) : (
              recentActivity.slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="dash-activity-item"
                  onClick={() => onSelectIssue(item.issue_id)}
                >
                  <Avatar name={item.actor_name} color={item.actor_color} size={30} />
                  <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                    <div style={{ fontSize: 12.5, color: 'var(--text)', lineHeight: 1.4 }}>
                      <strong>{item.actor_name}</strong> {formatActivityLabel(item)}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className="ticket-code" style={{ fontSize: 10.5, padding: '0px 5px' }}>{item.ticket_no}</span>
                      <span>{timeAgo(item.created_at)}</span>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Recent Service Requests Table + Status Breakdown */}
      <section className="overview-grid">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recent Service Requests</h3>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('issues')}>
              View All Tickets
            </button>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Issue &amp; Ward</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>SLA</th>
                  <th>Support</th>
                </tr>
              </thead>
              <tbody>
                {recentServices.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                      No service requests recorded yet.
                    </td>
                  </tr>
                ) : (
                  recentServices.map((issue) => (
                    <tr key={issue.id} className="clickable" onClick={() => onSelectIssue(issue.id)}>
                      <td><span className="ticket-code">{issue.ticket_no}</span></td>
                      <td>
                        <div className="issue-row-title">{issue.title}</div>
                        <div className="issue-row-sub">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <MapPin size={12} /> {issue.ward}
                          </span>
                          <span>· {timeAgo(issue.created_at)}</span>
                        </div>
                      </td>
                      <td><PriorityBadge priority={issue.priority} /></td>
                      <td><StatusBadge status={issue.status} /></td>
                      <td><SlaBadge issue={issue} /></td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600, color: 'var(--accent-strong)' }}>
                          <ThumbsUp size={13} /> {issue.upvotes_count}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Status Distribution</h3>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ height: 185 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={(analytics?.byStatus || []).filter((d) => d.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={50}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {(analytics?.byStatus || [])
                      .filter((d) => d.value > 0)
                      .map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: 'var(--surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                      fontSize: 12.5,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 9 }}>
              {(analytics?.byStatus || []).map((st) => (
                <div key={st.key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)' }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: st.color }} />
                    {st.name}
                  </span>
                  <strong>{st.value}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
