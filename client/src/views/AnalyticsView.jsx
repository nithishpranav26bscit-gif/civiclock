import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  AreaChart,
  Area,
  Legend,
} from 'recharts';
import { CheckCircle2, Clock, Star, ShieldCheck } from 'lucide-react';

export default function AnalyticsView({ analytics }) {
  const s = analytics?.summary || {};
  const byCategory = analytics?.byCategory || [];
  const byWard = analytics?.byWard || [];
  const deptPerf = analytics?.departmentPerformance || [];
  const trend = analytics?.trend || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Performance & Public Analytics</h1>
          <p className="page-subtitle">
            Transparent reporting on municipal resolution velocity, SLA compliance, and citizen satisfaction.
          </p>
        </div>
      </div>

      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Logged Tickets</span>
            <div className="kpi-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
              <ShieldCheck size={18} />
            </div>
          </div>
          <div className="kpi-value">{s.total ?? 0}</div>
          <div className="kpi-meta">{s.active ?? 0} active · {s.resolved ?? 0} resolved</div>
        </div>

        <div className="kpi-card" style={{ borderTopColor: '#059669' }}>
          <div className="kpi-top">
            <span className="kpi-label">SLA On-Time Rate</span>
            <div className="kpi-icon" style={{ background: 'var(--status-resolved-bg)', color: 'var(--status-resolved-fg)' }}>
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className="kpi-value">{s.sla_compliance_rate ?? 100}%</div>
          <div className="kpi-meta">Target benchmark: 90% on-time</div>
        </div>

        <div className="kpi-card" style={{ borderTopColor: '#0284C7' }}>
          <div className="kpi-top">
            <span className="kpi-label">Avg Resolution Time</span>
            <div className="kpi-icon" style={{ background: 'var(--prio-medium-bg)', color: 'var(--prio-medium-fg)' }}>
              <Clock size={18} />
            </div>
          </div>
          <div className="kpi-value">{s.avg_resolution_hours ? `${s.avg_resolution_hours}h` : '—'}</div>
          <div className="kpi-meta">From submission to field resolution</div>
        </div>

        <div className="kpi-card" style={{ borderTopColor: '#D97706' }}>
          <div className="kpi-top">
            <span className="kpi-label">Citizen Satisfaction</span>
            <div className="kpi-icon" style={{ background: 'var(--status-triaged-bg)', color: 'var(--status-triaged-fg)' }}>
              <Star size={18} />
            </div>
          </div>
          <div className="kpi-value">{s.avg_rating ? `${s.avg_rating}/5` : '—'}</div>
          <div className="kpi-meta">Based on {s.rating_count ?? 0} verified ratings</div>
        </div>
      </section>

      <div className="charts-grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Submissions vs. Resolutions (Last 30 Days)</h3>
          </div>
          <div className="card-body" style={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="date" tick={{ fontSize: 11.5, fill: 'var(--text-muted)' }} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11.5, fill: 'var(--text-muted)' }} axisLine={false} />
                <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="submitted" name="Submitted" stroke="#145DA0" fill="#145DA0" fillOpacity={0.16} strokeWidth={2.2} />
                <Area type="monotone" dataKey="resolved" name="Resolved" stroke="#059669" fill="#059669" fillOpacity={0.16} strokeWidth={2.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Volume by Service Category</h3>
          </div>
          <div className="card-body" style={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byCategory} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11.5, fill: 'var(--text-muted)' }} axisLine={false} />
                <YAxis type="category" dataKey="name" width={125} tick={{ fontSize: 11.5, fill: 'var(--text-secondary)' }} axisLine={false} />
                <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10 }} />
                <Bar dataKey="count" name="Total" fill="#145DA0" radius={[0, 6, 6, 0]} />
                <Bar dataKey="resolved" name="Resolved" fill="#059669" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <h3 className="card-title">Requests by Ward / District</h3>
        </div>
        <div className="card-body" style={{ height: 260 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byWard}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis
                dataKey="ward"
                tickFormatter={(v) => v.replace(/^Ward \d+ - /, '')}
                tick={{ fontSize: 12, fill: 'var(--text-secondary)' }}
                axisLine={false}
              />
              <YAxis allowDecimals={false} tick={{ fontSize: 11.5, fill: 'var(--text-muted)' }} axisLine={false} />
              <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="active" name="Active" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
              <Bar dataKey="resolved" name="Resolved" fill="#059669" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Department SLA Scorecard</h3>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Department</th>
                <th>Director</th>
                <th>SLA Target</th>
                <th>Total / Open</th>
                <th>Resolution Rate</th>
                <th>Avg Time</th>
                <th>Rating</th>
              </tr>
            </thead>
            <tbody>
              {deptPerf.map((d) => (
                <tr key={d.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span style={{ width: 10, height: 10, borderRadius: 3, background: d.color }} />
                      <strong>{d.name}</strong>
                    </div>
                  </td>
                  <td style={{ color: 'var(--text-secondary)' }}>{d.head_name}</td>
                  <td><span className="ticket-code">{d.sla_hours}h</span></td>
                  <td>{d.total} total · <strong>{d.open_count}</strong> open</td>
                  <td style={{ minWidth: 160 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div className="progress-track" style={{ flex: 1 }}>
                        <div className="progress-fill" style={{ width: `${d.resolution_rate}%` }} />
                      </div>
                      <span style={{ fontSize: 12.5, fontWeight: 700, width: 38 }}>{d.resolution_rate}%</span>
                    </div>
                  </td>
                  <td>{d.avg_hours ? `${d.avg_hours}h` : '—'}</td>
                  <td>{d.avg_rating ? `${d.avg_rating} ★` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
