import React, { useState } from 'react';
import { X, Save, ShieldCheck } from 'lucide-react';
import { api } from '../api.js';

export default function EditServiceModal({ service, departments = [], onClose, onSaved, onToast }) {
  const isNew = !service?.id;
  const [form, setForm] = useState({
    name: service?.name || '',
    category: service?.category || 'Certificates & Identity',
    department_id: service?.department_id || (departments[0]?.id ?? ''),
    short_description: service?.short_description || '',
    description: service?.description || '',
    fee_amount: service?.fee_amount || 'Free',
    processing_time: service?.processing_time || '5–7 business days',
    delivery_mode: service?.delivery_mode || 'online',
    min_age: service?.min_age ?? '',
    max_age: service?.max_age ?? '',
    age_requirement: service?.age_requirement || '18 years or older',
    residency_requirement: service?.residency_requirement || 'City resident within municipal limits',
    income_limit: service?.income_limit || 'No income restriction',
    eligibility_notes: service?.eligibility_notes || '',
    eligibility_text: (service?.eligibility || []).join('\n'),
    required_docs_text: (service?.required_docs || []).join('\n'),
    steps_text: (service?.steps || []).join('\n'),
    is_featured: Boolean(service?.is_featured),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category.trim(),
        department_id: form.department_id ? Number(form.department_id) : null,
        short_description: form.short_description.trim(),
        description: form.description.trim(),
        fee_amount: form.fee_amount.trim() || 'Free',
        processing_time: form.processing_time.trim(),
        delivery_mode: form.delivery_mode,
        min_age: form.min_age === '' ? null : Number(form.min_age),
        max_age: form.max_age === '' ? null : Number(form.max_age),
        age_requirement: form.age_requirement.trim(),
        residency_requirement: form.residency_requirement.trim(),
        income_limit: form.income_limit.trim(),
        eligibility_notes: form.eligibility_notes.trim(),
        eligibility: form.eligibility_text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
        required_docs: form.required_docs_text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
        steps: form.steps_text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
        is_featured: form.is_featured,
      };

      const res = isNew
        ? await api.createGovService(payload)
        : await api.updateGovService(service.id, payload);

      onToast?.(isNew ? `Created service "${res.service.name}".` : `Updated "${res.service.name}".`, 'success');
      onSaved?.(res.service);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save service information.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="service-icon-box" style={{ width: 38, height: 38 }}>
              <ShieldCheck size={19} />
            </div>
            <div>
              <h3 style={{ fontSize: 17.5 }}>{isNew ? 'Create Government Service' : 'Update Service & Eligibility Information'}</h3>
              <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Admin-only editor · Changes persist immediately to SQLite
              </p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {error && <div className="error-banner">{error}</div>}

            <div className="form-grid">
              <div className="field full">
                <label>Service Name *</label>
                <input className="text-input" required minLength={3} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>

              <div className="field">
                <label>Category *</label>
                <select className="select-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  <option>Certificates &amp; Identity</option>
                  <option>Property &amp; Housing</option>
                  <option>Utilities &amp; Water</option>
                  <option>Business &amp; Permits</option>
                  <option>Roads &amp; Transport</option>
                  <option>Public Health &amp; Welfare</option>
                </select>
              </div>

              <div className="field">
                <label>Department</label>
                <select className="select-input" value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>Official Fee</label>
                <input className="text-input" placeholder="Free or $25.00" value={form.fee_amount} onChange={(e) => setForm({ ...form, fee_amount: e.target.value })} />
              </div>

              <div className="field">
                <label>Processing Time</label>
                <input className="text-input" placeholder="3–5 business days" value={form.processing_time} onChange={(e) => setForm({ ...form, processing_time: e.target.value })} />
              </div>

              <div className="field full">
                <label>Short Description</label>
                <input className="text-input" required value={form.short_description} onChange={(e) => setForm({ ...form, short_description: e.target.value })} />
              </div>

              <div className="field full">
                <label>Full Description</label>
                <textarea className="textarea-input" style={{ minHeight: 72 }} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
            </div>

            {/* Structured Age & Residency Eligibility Box */}
            <div className="card" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}>
              <div className="card-body" style={{ padding: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent-strong)', marginBottom: 12 }}>
                  Age, Residency &amp; Eligibility Requirements
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label>Minimum Age (optional)</label>
                    <input type="number" min={0} max={120} className="text-input" placeholder="e.g. 18 or 65" value={form.min_age} onChange={(e) => setForm({ ...form, min_age: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>Maximum Age (optional)</label>
                    <input type="number" min={0} max={120} className="text-input" placeholder="Leave blank for no max" value={form.max_age} onChange={(e) => setForm({ ...form, max_age: e.target.value })} />
                  </div>
                  <div className="field full">
                    <label>Age Requirement Summary</label>
                    <input className="text-input" placeholder="e.g., 18+ years (or parent / legal guardian)" value={form.age_requirement} onChange={(e) => setForm({ ...form, age_requirement: e.target.value })} />
                  </div>
                  <div className="field full">
                    <label>Residency Requirement</label>
                    <input className="text-input" placeholder="e.g., Current resident within municipal city limits" value={form.residency_requirement} onChange={(e) => setForm({ ...form, residency_requirement: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>Income Limit</label>
                    <input className="text-input" placeholder="No income restriction" value={form.income_limit} onChange={(e) => setForm({ ...form, income_limit: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>Delivery Mode</label>
                    <select className="select-input" value={form.delivery_mode} onChange={(e) => setForm({ ...form, delivery_mode: e.target.value })}>
                      <option value="online">Online Only</option>
                      <option value="hybrid">Online &amp; In-Person</option>
                      <option value="in_person">In-Person Counter</option>
                    </select>
                  </div>
                  <div className="field full">
                    <label>Additional Eligibility Notes</label>
                    <input className="text-input" placeholder="Special exceptions, renewal cycle, or verification details..." value={form.eligibility_notes} onChange={(e) => setForm({ ...form, eligibility_notes: e.target.value })} />
                  </div>
                </div>
              </div>
            </div>

            <div className="form-grid">
              <div className="field full">
                <label>Eligibility Criteria Checklist (one requirement per line)</label>
                <textarea className="textarea-input" style={{ minHeight: 88 }} value={form.eligibility_text} onChange={(e) => setForm({ ...form, eligibility_text: e.target.value })} />
              </div>
              <div className="field full">
                <label>Required Documents (one document per line)</label>
                <textarea className="textarea-input" style={{ minHeight: 88 }} value={form.required_docs_text} onChange={(e) => setForm({ ...form, required_docs_text: e.target.value })} />
              </div>
              <div className="field full">
                <label>Application Steps (one step per line)</label>
                <textarea className="textarea-input" style={{ minHeight: 80 }} value={form.steps_text} onChange={(e) => setForm({ ...form, steps_text: e.target.value })} />
              </div>
            </div>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
              <input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} />
              Mark as Featured / Popular Service
            </label>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={15} /> {saving ? 'Saving...' : isNew ? 'Create Service' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
