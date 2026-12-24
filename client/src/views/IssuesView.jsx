import React, { useState } from 'react';
import {
  List,
  Columns3,
  Download,
  Plus,
  ThumbsUp,
  MessageSquare,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { StatusBadge, PriorityBadge, SlaBadge, Avatar } from '../components/Badges.jsx';
import { CategoryIcon } from '../components/Icons.jsx';
import { timeAgo } from '../utils/format.js';

const KANBAN_COLS = [
  { key: 'open', label: 'Open', color: '#DC2626' },
  { key: 'triaged', label: 'Triaged', color: '#D97706' },
  { key: 'in_progress', label: 'In Progress', color: '#1D4ED8' },
  { key: 'resolved', label: 'Resolved', color: '#059669' },
];

export default function IssuesView({
  issues,
  loading,
  meta,
  filters,
  onFiltersChange,
  onSelectIssue,
  onOpenReport,
  onUpvote,
  onToast,
}) {
  const { user, isStaff } = useAuth();
  const [layout, setLayout] = useState('list');
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      await api.exportIssuesCsv(filters);
      onToast?.('Exported filtered tickets to CSV.', 'success');
    } catch (err) {
      onToast?.(err.message || 'CSV export failed.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const resetFilters = () =>
    onFiltersChange({
      status: 'all',
      priority: 'all',
      category: 'all',
      ward: 'all',
      department_id: 'all',
      scope: 'all',
      sort: 'newest',
    });

  const hasActiveFilters =
    filters.status !== 'all' ||
    filters.priority !== 'all' ||
    filters.category !== 'all' ||
    filters.ward !== 'all' ||
    filters.department_id !== 'all' ||
    filters.scope !== 'all';

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Services &amp; Issue Requests</h1>
          <p className="page-subtitle">
            Request municipal services, filter active tickets, upvote issues, and track department progress.
          </p>
        </div>
        <div className="page-actions">
          {isStaff && (
            <button className="btn btn-secondary" onClick={handleExport} disabled={exporting}>
              <Download size={15} />
              {exporting ? 'Exporting...' : 'Export CSV'}
            </button>
          )}
          <div className="segmented">
            <button className={layout === 'list' ? 'active' : ''} onClick={() => setLayout('list')}>
              <List size={14} /> List
            </button>
            <button className={layout === 'board' ? 'active' : ''} onClick={() => setLayout('board')}>
              <Columns3 size={14} /> Board
            </button>
          </div>
          <button className="btn btn-primary" onClick={onOpenReport}>
            <Plus size={16} /> New Request
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="filter-bar">
        {user && (
          <div className="segmented">
            <button className={filters.scope === 'all' ? 'active' : ''} onClick={() => onFiltersChange({ ...filters, scope: 'all' })}>
              All Tickets
            </button>
            <button className={filters.scope === 'mine' ? 'active' : ''} onClick={() => onFiltersChange({ ...filters, scope: 'mine' })}>
              My Reports
            </button>
            {isStaff && (
              <button className={filters.scope === 'assigned' ? 'active' : ''} onClick={() => onFiltersChange({ ...filters, scope: 'assigned' })}>
                Assigned to Me
              </button>
            )}
          </div>
        )}

        <select
          className="select-input"
          aria-label="Filter by status"
          value={filters.status}
          onChange={(e) => onFiltersChange({ ...filters, status: e.target.value })}
        >
          <option value="all">All Statuses</option>
          <option value="open">Open</option>
          <option value="triaged">Triaged</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>

        <select
          className="select-input"
          aria-label="Filter by priority"
          value={filters.priority}
          onChange={(e) => onFiltersChange({ ...filters, priority: e.target.value })}
        >
          <option value="all">All Priorities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <select
          className="select-input"
          aria-label="Filter by category"
          value={filters.category}
          onChange={(e) => onFiltersChange({ ...filters, category: e.target.value })}
        >
          <option value="all">All Categories</option>
          {(meta?.categories || []).map((c) => (
            <option key={c.key} value={c.key}>{c.label}</option>
          ))}
        </select>

        <select
          className="select-input"
          aria-label="Filter by ward"
          value={filters.ward}
          onChange={(e) => onFiltersChange({ ...filters, ward: e.target.value })}
        >
          <option value="all">All Wards</option>
          {(meta?.wards || []).map((w) => (
            <option key={w.id} value={w.id}>{w.short}</option>
          ))}
        </select>

        <select
          className="select-input"
          aria-label="Sort tickets"
          value={filters.sort}
          onChange={(e) => onFiltersChange({ ...filters, sort: e.target.value })}
        >
          <option value="newest">Sort: Newest</option>
          <option value="priority">Sort: Priority</option>
          <option value="upvotes">Sort: Most Supported</option>
          <option value="due">Sort: SLA Due Soonest</option>
          <option value="oldest">Sort: Oldest</option>
        </select>

        {hasActiveFilters && (
          <button className="btn btn-ghost btn-sm" onClick={resetFilters}>
            <RotateCcw size={13} /> Reset
          </button>
        )}
      </div>

      {loading ? (
        <div className="card">
          <div className="empty-state">
            <div className="spinner" />
            <span>Loading municipal tickets...</span>
          </div>
        </div>
      ) : layout === 'list' ? (
        <div className="card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Issue & Location</th>
                  <th>Department</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>SLA</th>
                  <th>Assignee</th>
                  <th>Support</th>
                </tr>
              </thead>
              <tbody>
                {issues.length === 0 ? (
                  <tr>
                    <td colSpan={8}>
                      <div className="empty-state">
                        <strong style={{ color: 'var(--text)' }}>No matching service requests</strong>
                        <span>Try clearing filters or submit a new issue ticket.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  issues.map((issue) => (
                    <tr key={issue.id} className="clickable" onClick={() => onSelectIssue(issue.id)}>
                      <td><span className="ticket-code">{issue.ticket_no}</span></td>
                      <td style={{ maxWidth: 340 }}>
                        <div className="issue-row-title">{issue.title}</div>
                        <div className="issue-row-sub">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <CategoryIcon category={issue.category} size={12} />
                            {issue.ward}
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <MessageSquare size={12} /> {issue.comments_count}
                          </span>
                          <span>· {timeAgo(issue.created_at)}</span>
                        </div>
                      </td>
                      <td>
                        <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                          {issue.department_name}
                        </span>
                      </td>
                      <td><PriorityBadge priority={issue.priority} /></td>
                      <td><StatusBadge status={issue.status} /></td>
                      <td><SlaBadge issue={issue} /></td>
                      <td>
                        {issue.assignee_name ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                            <Avatar name={issue.assignee_name} color={issue.assignee_color} size={24} />
                            <span style={{ fontSize: 12.5 }}>{issue.assignee_name.replace('Officer ', '')}</span>
                          </div>
                        ) : (
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Unassigned</span>
                        )}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <button
                          className={`upvote-btn ${issue.has_upvoted ? 'active' : ''}`}
                          onClick={() => onUpvote(issue.id)}
                          aria-label={`Support ${issue.ticket_no}`}
                        >
                          <ThumbsUp size={13} />
                          {issue.upvotes_count}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="kanban-grid">
          {KANBAN_COLS.map((col) => {
            const colIssues = issues.filter((i) =>
              col.key === 'resolved' ? ['resolved', 'closed'].includes(i.status) : i.status === col.key
            );
            return (
              <div className="kanban-col" key={col.key}>
                <div className="kanban-col-header">
                  <div className="kanban-col-title">
                    <span style={{ width: 9, height: 9, borderRadius: '50%', background: col.color }} />
                    {col.label}
                  </div>
                  <span className="kanban-count">{colIssues.length}</span>
                </div>
                <div className="kanban-col-body">
                  {colIssues.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: 24, fontSize: 12.5, color: 'var(--text-muted)' }}>
                      No tickets
                    </div>
                  ) : (
                    colIssues.map((issue) => (
                      <div key={issue.id} className="kanban-card" onClick={() => onSelectIssue(issue.id)}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <span className="ticket-code">{issue.ticket_no}</span>
                          <PriorityBadge priority={issue.priority} />
                        </div>
                        <div style={{ fontWeight: 700, fontSize: 13.5, lineHeight: 1.35 }}>{issue.title}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                          <MapPin size={12} /> {issue.location_text}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                          <SlaBadge issue={issue} />
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-muted)' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              <ThumbsUp size={12} /> {issue.upvotes_count}
                            </span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              <MessageSquare size={12} /> {issue.comments_count}
                            </span>
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
