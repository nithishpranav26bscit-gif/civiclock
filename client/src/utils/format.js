export const STATUS_META = {
  open: { label: 'Open', color: '#DC2626', bg: 'var(--status-open-bg)', fg: 'var(--status-open-fg)' },
  triaged: { label: 'Triaged', color: '#D97706', bg: 'var(--status-triaged-bg)', fg: 'var(--status-triaged-fg)' },
  in_progress: { label: 'In Progress', color: '#2563EB', bg: 'var(--status-progress-bg)', fg: 'var(--status-progress-fg)' },
  resolved: { label: 'Resolved', color: '#059669', bg: 'var(--status-resolved-bg)', fg: 'var(--status-resolved-fg)' },
  closed: { label: 'Closed', color: '#64748B', bg: 'var(--status-closed-bg)', fg: 'var(--status-closed-fg)' },
};

export const PRIORITY_META = {
  critical: { label: 'Critical', color: '#B91C1C', bg: 'var(--prio-critical-bg)', fg: 'var(--prio-critical-fg)' },
  high: { label: 'High', color: '#C2410C', bg: 'var(--prio-high-bg)', fg: 'var(--prio-high-fg)' },
  medium: { label: 'Medium', color: '#0369A1', bg: 'var(--prio-medium-bg)', fg: 'var(--prio-medium-fg)' },
  low: { label: 'Low', color: '#475569', bg: 'var(--prio-low-bg)', fg: 'var(--prio-low-fg)' },
};

export const ROLE_META = {
  citizen: { label: 'Citizen', bg: 'var(--surface-muted)', fg: 'var(--text-secondary)' },
  staff: { label: 'Staff Officer', bg: 'var(--status-progress-bg)', fg: 'var(--status-progress-fg)' },
  admin: { label: 'Administrator', bg: 'var(--accent-soft)', fg: 'var(--accent-strong)' },
};

export const ANNOUNCEMENT_META = {
  emergency: { label: 'Emergency', color: '#DC2626', bg: 'var(--status-open-bg)', fg: 'var(--status-open-fg)' },
  maintenance: { label: 'Maintenance', color: '#D97706', bg: 'var(--status-triaged-bg)', fg: 'var(--status-triaged-fg)' },
  advisory: { label: 'Advisory', color: '#2563EB', bg: 'var(--status-progress-bg)', fg: 'var(--status-progress-fg)' },
  update: { label: 'City Update', color: '#059669', bg: 'var(--status-resolved-bg)', fg: 'var(--status-resolved-fg)' },
};

export function parseUtc(sqlDate) {
  if (!sqlDate) return null;
  if (sqlDate.includes('T')) return new Date(sqlDate);
  return new Date(sqlDate.replace(' ', 'T') + 'Z');
}

export function timeAgo(sqlDate) {
  const date = parseUtc(sqlDate);
  if (!date || Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(sqlDate) {
  const date = parseUtc(sqlDate);
  if (!date || Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function getSlaInfo(issue) {
  if (!issue?.due_date) return null;
  if (['resolved', 'closed'].includes(issue.status)) {
    const resDate = parseUtc(issue.resolved_at);
    const dueDate = parseUtc(issue.due_date);
    if (resDate && dueDate && resDate <= dueDate) {
      return { label: 'Met SLA', tone: 'good' };
    }
    if (resDate && dueDate) {
      return { label: 'Past SLA', tone: 'muted' };
    }
    return null;
  }

  const dueDate = parseUtc(issue.due_date);
  const diffHrs = Math.round((dueDate.getTime() - Date.now()) / 3600000);
  if (diffHrs < 0) {
    const over = Math.abs(diffHrs);
    return { label: over >= 24 ? `${Math.floor(over / 24)}d overdue` : `${over}h overdue`, tone: 'overdue' };
  }
  if (diffHrs <= 12) {
    return { label: `Due in ${Math.max(1, diffHrs)}h`, tone: 'soon' };
  }
  if (diffHrs < 48) {
    return { label: `Due in ${diffHrs}h`, tone: 'ok' };
  }
  return { label: `Due in ${Math.round(diffHrs / 24)}d`, tone: 'ok' };
}

export function getInitials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'CD';
}

export function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatActivityLabel(item) {
  switch (item.action) {
    case 'created':
      return 'reported this issue';
    case 'status_changed':
      return `moved status from ${STATUS_META[item.old_value]?.label || item.old_value} to ${STATUS_META[item.new_value]?.label || item.new_value}`;
    case 'priority_changed':
      return `changed priority from ${item.old_value} to ${item.new_value}`;
    case 'assigned':
      return `assigned ticket to ${item.new_value}`;
    case 'department_changed':
      return `transferred from ${item.old_value} to ${item.new_value}`;
    case 'rated':
      return `rated the resolution ${item.new_value}`;
    default:
      return item.action.replace(/_/g, ' ');
  }
}
