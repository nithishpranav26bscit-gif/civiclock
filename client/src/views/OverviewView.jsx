import React from 'react';
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Map,
  ArrowRight,
  Megaphone,
  ShieldCheck,
  ThumbsUp,
  MapPin,
  Calendar,
  CheckSquare,
  FolderOpen,
  User,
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
import { StatusBadge, PriorityBadge, SlaBadge } from '../components/Badges.jsx';
import { CategoryIcon } from '../components/Icons.jsx';
import { timeAgo } from '../utils/format.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function OverviewView({
  analytics,
  issues,
  announcements,
  meta,
  onOpenReport,
  onNavigate,
  onSelectIssue,
  onFilterByCategory,
}) {
  const { user } = useAuth();
  const s = analytics?.summary || {};
  const pinnedAlert = announcements?.find((a) => a.is_pinned) || announcements?.[0];
  const recentIssues = (issues || []).slice(0, 6);
  const quickServices = (meta?.categories || []).slice(0, 4);

  return (
    <div>
      {/* Crisp Blue & White Official Portal Banner */}
      <section className="hero-banner">
        <div>
          <div className="hero-eyebrow">
            <ShieldCheck size={14} />
            Official Municipal Service Portal
          </div>
          <h1 className="hero-title">
            {user ? `Welcome back, ${user.name.split(' ')[0]}` : 'Welcome to CivicDesk'}
          </h1>
          <p className="hero-subtitle">
            Report neighborhood infrastructure issues, monitor real-time resolution progress, inspect city ward maps, and review public works performance.
          </p>
        </div>
        <div className="hero-actions">
          <button className="btn btn-white" onClick={onOpenReport}>
            <Plus size={16} />
            Report an Issue
          </button>
          <button className="btn btn-outline-white" onClick={() => onNavigate('map')}>
            <Map size={16} />
            View City Map
          </button>
        </div>
      </section>

      {/* Pinned City Advisory */}
      {pinnedAlert && (
        <div className={`alert-strip ${pinnedAlert.type}`}>
          <Megaphone size={18} color={pinnedAlert.type === 'emergency' ? '#DC2626' : pinnedAlert.type === 'maintenance' ? '#D97706' : 'var(--accent)'} style={{ flexShrink: 0 }} />
          <div className="alert-strip-content">
            <div className="alert-strip-title">{pinnedAlert.title}</div>
            <div className="alert-strip-body">{pinnedAlert.body}</div>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('updates')}>
            All Updates
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Active Service Tickets</span>
            <div className="kpi-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
              <FileText size={18} />
            </div>
          </div>
          <div className="kpi-value">{s.active ?? '—'}</div>
          <div className="kpi-meta">
            <span>{s.open ?? 0} awaiting triage · {s.in_progress ?? 0} in progress</span>
          </div>
        </div>

        <div className="kpi-card" style={{ borderTopColor: '#DC2626' }}>
          <div className="kpi-top">
            <span className="kpi-label">Critical Priority</span>
            <div className="kpi-icon" style={{ background: 'var(--status-open-bg)', color: 'var(--status-open-fg)' }}>
              <AlertTriangle size={18} />
            </div>
          </div>
          <div className="kpi-value">{s.active_critical ?? '—'}</div>
          <div className="kpi-meta">
            <span>{s.overdue_count ?? 0} tickets currently past SLA</span>
          </div>
        </div>

        <div className="kpi-card" style={{ borderTopColor: '#059669' }}>
          <div className="kpi-top">
            <span className="kpi-label">Resolution Rate</span>
            <div className="kpi-icon" style={{ background: 'var(--status-resolved-bg)', color: 'var(--status-resolved-fg)' }}>
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className="kpi-value">{s.resolution_rate ?? 0}%</div>
          <div className="kpi-meta">
            <span>{s.resolved ?? 0} of {s.total ?? 0} total cases closed</span>
          </div>
        </div>

        <div className="kpi-card" style={{ borderTopColor: '#0284C7' }}>
          <div className="kpi-top">
            <span className="kpi-label">SLA Compliance</span>
            <div className="kpi-icon" style={{ background: 'var(--prio-medium-bg)', color: 'var(--prio-medium-fg)' }}>
              <Clock size={18} />
            </div>
          </div>
          <div className="kpi-value">{s.sla_compliance_rate ?? 100}%</div>
          <div className="kpi-meta">
            <span>Avg resolution: {s.avg_resolution_hours ? `${s.avg_resolution_hours}h` : '—'}</span>
          </div>
        </div>
      </section>

      {/* Connected Workspace Portal Shortcuts */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700 }}>My Civic Workspace</h2>
        <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('issues')}>
          All Services <ArrowRight size={14} />
        </button>
      </div>
      <section className="services-grid">
        <button className="service-card" onClick={() => onNavigate('calendar')}>
          <div className="service-icon-box"><Calendar size={20} /></div>
          <div>
            <div className="service-card-title">Civic Calendar</div>
            <div className="service-card-sub">Hearings, maintenance & SLAs</div>
          </div>
        </button>
        <button className="service-card" onClick={() => onNavigate('tasks')}>
          <div className="service-icon-box"><CheckSquare size={20} /></div>
          <div>
            <div className="service-card-title">My Tasks</div>
            <div className="service-card-sub">Checklists & follow-ups</div>
          </div>
        </button>
        <button className="service-card" onClick={() => onNavigate('documents')}>
          <div className="service-icon-box"><FolderOpen size={20} /></div>
          <div>
            <div className="service-card-title">Documents Vault</div>
            <div className="service-card-sub">Permits, forms & receipts</div>
          </div>
        </button>
        <button className="service-card" onClick={() => onNavigate('profile')}>
          <div className="service-icon-box"><User size={20} /></div>
          <div>
            <div className="service-card-title">My Profile</div>
            <div className="service-card-sub">Account & ward settings</div>
          </div>
        </button>
      </section>

      {/* Quick Civic Services Cards */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700 }}>Quick Department Services</h2>
        <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('issues')}>
          Browse all categories <ArrowRight size={14} />
        </button>
      </div>
      <section className="services-grid">
        {quickServices.map((cat) => (
          <button
            key={cat.key}
            className="service-card"
            onClick={() => onFilterByCategory(cat.key)}
          >
            <div className="service-icon-box">
              <CategoryIcon category={cat.key} size={20} />
            </div>
            <div>
              <div className="service-card-title">{cat.label}</div>
              <div className="service-card-sub">View active tickets</div>
            </div>
          </button>
        ))}
      </section>

      {/* Analytics Row */}
      <section className="overview-grid">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">30-Day Service Request Trend</h3>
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

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Tickets by Status</h3>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ height: 170 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={(analytics?.byStatus || []).filter((d) => d.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={74}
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
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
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

      {/* Recent Priority Issues Table */}
      <section className="card">
        <div className="card-header">
          <h3 className="card-title">Recent Municipal Service Requests</h3>
          <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('issues')}>
            View All Tickets
          </button>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Issue & Location</th>
                <th>Priority</th>
                <th>Status</th>
                <th>SLA</th>
                <th>Support</th>
              </tr>
            </thead>
            <tbody>
              {recentIssues.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                    No issues reported yet.
                  </td>
                </tr>
              ) : (
                recentIssues.map((issue) => (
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
      </section>
    </div>
  );
}
