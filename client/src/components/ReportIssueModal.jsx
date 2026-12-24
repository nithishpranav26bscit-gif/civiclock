import React, { useMemo, useState } from 'react';
import { X, Upload, MapPin, ShieldAlert, Clock } from 'lucide-react';
import { api } from '../api.js';
import { CategoryIcon } from './Icons.jsx';
import WardMap from './WardMap.jsx';

const PRIORITY_MULT = { critical: 0.25, high: 0.5, medium: 1, low: 1.5 };

export default function ReportIssueModal({ open, onClose, meta, onCreated, onToast }) {
  const categories = meta?.categories || [];
  const departments = meta?.departments || [];
  const wards = meta?.wards || [];

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'roads',
    priority: 'medium',
    location_text: '',
    ward: 'Ward 2 - Civic Core',
    map_x: 56,
    map_y: 28,
  });
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const selectedDept = useMemo(() => {
    const cat = categories.find((c) => c.key === form.category);
    return departments.find((d) => d.code === cat?.departmentCode);
  }, [categories, departments, form.category]);

  const estimatedSlaHours = useMemo(() => {
    const base = selectedDept?.sla_hours || 72;
    return Math.max(4, Math.round(base * (PRIORITY_MULT[form.priority] || 1)));
  }, [selectedDept, form.priority]);

  if (!open) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be 5 MB or smaller.');
      return;
    }
    setError('');
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result));
    reader.readAsDataURL(file);
  };

  const resetAndClose = () => {
    setError('');
    setPhotoFile(null);
    setPhotoPreview('');
    setForm({
      title: '',
      description: '',
      category: 'roads',
      priority: 'medium',
      location_text: '',
      ward: 'Ward 2 - Civic Core',
      map_x: 56,
      map_y: 28,
    });
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      let payload;
      if (photoFile) {
        payload = new FormData();
        Object.entries(form).forEach(([k, v]) => payload.append(k, String(v)));
        payload.append('photo', photoFile);
      } else {
        payload = { ...form };
      }
      const res = await api.createIssue(payload);
      onToast?.(`Submitted ${res.issue.ticket_no} to ${res.issue.department_name}.`, 'success');
      onCreated?.(res.issue);
      resetAndClose();
    } catch (err) {
      setError(err.message || 'Could not submit service request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="backdrop" onClick={resetAndClose}>
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 style={{ fontSize: 18 }}>Submit Civic Service Request</h3>
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
              Automatically routed to the responsible municipal department with SLA tracking.
            </p>
          </div>
          <button className="icon-btn" onClick={resetAndClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {error && <div className="error-banner">{error}</div>}

            <div className="field">
              <label>Service Category</label>
              <div className="category-grid">
                {categories.map((cat) => (
                  <button
                    type="button"
                    key={cat.key}
                    className={`category-option ${form.category === cat.key ? 'active' : ''}`}
                    onClick={() => setForm({ ...form, category: cat.key })}
                  >
                    <CategoryIcon category={cat.key} size={18} />
                    <span>{cat.label}</span>
                  </button>
                ))}
              </div>
              {selectedDept && (
                <div className="routing-callout">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <ShieldAlert size={14} />
                    Routed to <strong>{selectedDept.name}</strong>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Clock size={13} />
                    Target SLA: <strong>{estimatedSlaHours}h</strong>
                  </span>
                </div>
              )}
            </div>

            <div className="form-grid">
              <div className="field full">
                <label htmlFor="issue-title">Issue Title</label>
                <input
                  id="issue-title"
                  className="text-input"
                  required
                  minLength={4}
                  placeholder="e.g., Broken streetlight outside City Library entrance"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>

              <div className="field full">
                <label htmlFor="issue-desc">Detailed Description</label>
                <textarea
                  id="issue-desc"
                  className="textarea-input"
                  required
                  minLength={10}
                  placeholder="Describe the issue, any immediate safety risks, and helpful landmarks for the field crew..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="issue-location">Street Address / Landmark</label>
                <div style={{ position: 'relative' }}>
                  <MapPin size={15} style={{ position: 'absolute', left: 10, top: 10.5, color: 'var(--text-muted)' }} />
                  <input
                    id="issue-location"
                    className="text-input"
                    required
                    style={{ width: '100%', paddingLeft: 32 }}
                    placeholder="e.g., 412 Oakridge Ave & 4th St"
                    value={form.location_text}
                    onChange={(e) => setForm({ ...form, location_text: e.target.value })}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="issue-ward">Ward / District</label>
                <select
                  id="issue-ward"
                  className="select-input"
                  value={form.ward}
                  onChange={(e) => setForm({ ...form, ward: e.target.value })}
                >
                  {wards.map((w) => (
                    <option key={w.id} value={w.id}>{w.id}</option>
                  ))}
                </select>
              </div>

              <div className="field full">
                <label>Urgency / Priority Level</label>
                <div className="segmented" style={{ width: '100%' }}>
                  {['low', 'medium', 'high', 'critical'].map((p) => (
                    <button
                      type="button"
                      key={p}
                      className={form.priority === p ? 'active' : ''}
                      style={{ flex: 1, justifyContent: 'center', textTransform: 'capitalize' }}
                      onClick={() => setForm({ ...form, priority: p })}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field full">
                <label>Pin Exact Location on Map</label>
                <WardMap
                  pinMode
                  compact
                  wards={wards}
                  pinPosition={{ x: form.map_x, y: form.map_y }}
                  onPinChange={({ x, y, ward }) =>
                    setForm((prev) => ({ ...prev, map_x: x, map_y: y, ...(ward ? { ward } : {}) }))
                  }
                />
              </div>

              <div className="field full">
                <label>Evidence Photo (optional, max 5 MB)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                  <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                    <Upload size={14} />
                    {photoFile ? 'Change Photo' : 'Upload Photo'}
                    <input type="file" accept="image/*" hidden onChange={handleFileChange} />
                  </label>
                  {photoFile && (
                    <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      {photoFile.name} ({Math.round(photoFile.size / 1024)} KB)
                    </span>
                  )}
                  {photoPreview && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setPhotoFile(null);
                        setPhotoPreview('');
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
                {photoPreview && (
                  <img
                    src={photoPreview}
                    alt="Upload preview"
                    style={{ marginTop: 8, maxHeight: 160, borderRadius: 10, border: '1px solid var(--border)', objectFit: 'cover' }}
                  />
                )}
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={resetAndClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Submitting Request...' : 'Submit Service Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
