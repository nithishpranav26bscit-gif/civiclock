import React, { useState } from 'react';
import { Megaphone, Plus, Pin, Trash2, X, MapPin } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { AnnouncementBadge } from '../components/Badges.jsx';
import { timeAgo } from '../utils/format.js';

export default function UpdatesView({ announcements, meta, onRefresh, onToast }) {
  const { isStaff, isAdmin } = useAuth();
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    title: '',
    body: '',
    type: 'advisory',
    ward: 'All Wards',
    is_pinned: false,
  });
  const [submitting, setSubmitting] = useState(false);

  const handlePublish = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.createAnnouncement(form);
      setForm({ title: '', body: '', type: 'advisory', ward: 'All Wards', is_pinned: false });
      setShowModal(false);
      await onRefresh?.();
      onToast?.('Civic update published.', 'success');
    } catch (err) {
      onToast?.(err.message || 'Could not publish update.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this public announcement?')) return;
    try {
      await api.deleteAnnouncement(id);
      await onRefresh?.();
      onToast?.('Announcement removed.', 'info');
    } catch (err) {
      onToast?.(err.message || 'Delete failed.', 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">City Notices & Public Advisories</h1>
          <p className="page-subtitle">
            Official bulletins on scheduled maintenance, emergency advisories, and civic project updates.
          </p>
        </div>
        {isStaff && (
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            <Plus size={16} /> Publish Notice
          </button>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {(announcements || []).length === 0 ? (
          <div className="card">
            <div className="empty-state">
              <Megaphone size={28} color="var(--text-muted)" />
              <span>No public advisories posted right now.</span>
            </div>
          </div>
        ) : (
          announcements.map((a) => (
            <article
              key={a.id}
              className="card"
              style={{
                borderLeft: `4px solid ${a.type === 'emergency' ? '#DC2626' : a.type === 'maintenance' ? '#D97706' : a.type === 'update' ? '#059669' : '#145DA0'}`,
              }}
            >
              <div className="card-body">
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <AnnouncementBadge type={a.type} />
                    {Boolean(a.is_pinned) && (
                      <span className="badge" style={{ background: 'var(--accent-soft)', color: 'var(--accent-strong)' }}>
                        <Pin size={11} /> Pinned
                      </span>
                    )}
                    <span style={{ fontSize: 12, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <MapPin size={12} /> {a.ward}
                    </span>
                  </div>
                  {isAdmin && (
                    <button className="icon-btn" style={{ width: 32, height: 32, color: 'var(--danger)' }} onClick={() => handleDelete(a.id)} aria-label="Delete announcement">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
                <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 6 }}>{a.title}</h3>
                <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, fontSize: 14 }}>{a.body}</p>
                <div style={{ marginTop: 12, fontSize: 12, color: 'var(--text-muted)' }}>
                  Published by <strong>{a.author_name}</strong> · {timeAgo(a.created_at)}
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      {showModal && (
        <div className="backdrop" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontSize: 17 }}>Publish Public Notice</h3>
              <button className="icon-btn" onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handlePublish}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="field">
                  <label>Headline</label>
                  <input
                    className="text-input"
                    required
                    minLength={4}
                    placeholder="e.g., Temporary Road Closure on Maple St"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label>Notice Type</label>
                    <select className="select-input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                      <option value="advisory">Advisory</option>
                      <option value="maintenance">Scheduled Maintenance</option>
                      <option value="emergency">Emergency Alert</option>
                      <option value="update">City Update</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Affected Ward</label>
                    <select className="select-input" value={form.ward} onChange={(e) => setForm({ ...form, ward: e.target.value })}>
                      <option value="All Wards">All Wards</option>
                      {(meta?.wards || []).map((w) => (
                        <option key={w.id} value={w.id}>{w.id}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label>Notice Details</label>
                  <textarea
                    className="textarea-input"
                    required
                    minLength={10}
                    placeholder="Provide clear dates, affected areas, and resident instructions..."
                    value={form.body}
                    onChange={(e) => setForm({ ...form, body: e.target.value })}
                  />
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={form.is_pinned}
                    onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })}
                  />
                  Pin this notice to the top of the home dashboard
                </label>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Publishing...' : 'Publish Notice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
