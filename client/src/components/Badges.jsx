import React from 'react';
import { CheckCircle2, AlertCircle, Info, Clock } from 'lucide-react';
import {
  STATUS_META,
  PRIORITY_META,
  ROLE_META,
  ANNOUNCEMENT_META,
  getSlaInfo,
  getInitials,
} from '../utils/format.js';

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.open;
  return (
    <span className="badge" style={{ background: meta.bg, color: meta.fg }}>
      <span className="badge-dot" />
      {meta.label}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const meta = PRIORITY_META[priority] || PRIORITY_META.medium;
  return (
    <span className="badge" style={{ background: meta.bg, color: meta.fg }}>
      {meta.label}
    </span>
  );
}

export function RoleBadge({ role }) {
  const meta = ROLE_META[role] || ROLE_META.citizen;
  return (
    <span className="badge" style={{ background: meta.bg, color: meta.fg }}>
      {meta.label}
    </span>
  );
}

export function AnnouncementBadge({ type }) {
  const meta = ANNOUNCEMENT_META[type] || ANNOUNCEMENT_META.update;
  return (
    <span className="badge" style={{ background: meta.bg, color: meta.fg }}>
      {meta.label}
    </span>
  );
}

export function SlaBadge({ issue }) {
  const sla = getSlaInfo(issue);
  if (!sla) return null;
  return (
    <span className={`sla-pill ${sla.tone}`}>
      <Clock size={11} />
      {sla.label}
    </span>
  );
}

export function Avatar({ name, color = '#0F4C81', size = 30 }) {
  return (
    <span
      className="avatar"
      style={{
        width: size,
        height: size,
        background: color,
        fontSize: Math.max(10, Math.round(size * 0.38)),
      }}
      title={name}
    >
      {getInitials(name)}
    </span>
  );
}

export function ToastContainer({ toasts }) {
  if (!toasts.length) return null;
  return (
    <div className="toast-container" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type || 'info'}`}>
          {t.type === 'success' && <CheckCircle2 size={17} color="#10B981" />}
          {t.type === 'error' && <AlertCircle size={17} color="#EF4444" />}
          {(!t.type || t.type === 'info') && <Info size={17} color="#38BDF8" />}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
