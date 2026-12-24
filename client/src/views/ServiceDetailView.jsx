import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Clock,
  Building2,
  Globe,
  Layers,
  Download,
  Send,
  ArrowRight,
  ShieldCheck,
  Users,
  MapPin,
  UserCheck,
  Home,
  Wallet,
  AlertCircle,
  Pencil,
  Info,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ServiceIcon } from '../components/Icons.jsx';
import EditServiceModal from '../components/EditServiceModal.jsx';

const MODE_META = {
  online: { label: '100% Online', icon: Globe },
  hybrid: { label: 'Online & In-Person', icon: Layers },
  in_person: { label: 'In-Person Counter', icon: Building2 },
};

export default function ServiceDetailView({
  serviceIdOrSlug,
  meta,
  onBack,
  onSelectService,
  onOpenTicket,
  onRequireAuth,
  onToast,
}) {
  const { user, isAdmin } = useAuth();
  const [service, setService] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editOpen, setEditOpen] = useState(false);

  // Quick interactive eligibility checker state
  const [checkAge, setCheckAge] = useState('');
  const [isResident, setIsResident] = useState(true);

  const [applyForm, setApplyForm] = useState({
    location_text: '',
    ward: 'Ward 2 - Civic Core',
    priority: 'medium',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setSubmittedTicket(null);
    setCheckAge('');
    setIsResident(true);
    api.getGovService(serviceIdOrSlug)
      .then((res) => {
        if (!active) return;
        setService(res.service);
        setRelated(res.related || []);
        if (user?.neighborhood) {
          setApplyForm((prev) => ({ ...prev, ward: user.neighborhood }));
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Service not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [serviceIdOrSlug, user?.neighborhood]);

  const evaluateEligibility = () => {
    if (!service || checkAge === '') return null;
    const ageNum = Number(checkAge);
    if (!Number.isFinite(ageNum) || ageNum < 0 || ageNum > 120) {
      return { ok: false, message: 'Enter a valid age between 0 and 120.' };
    }
    const issues = [];
    if (service.min_age !== null && service.min_age !== undefined && ageNum < service.min_age) {
      issues.push(`Minimum age required is ${service.min_age} years (${service.age_requirement}).`);
    }
    if (service.max_age !== null && service.max_age !== undefined && ageNum > service.max_age) {
      issues.push(`Maximum age allowed is ${service.max_age} years.`);
    }
    if (!isResident) {
      issues.push(`Residency required: ${service.residency_requirement}.`);
    }
    if (issues.length === 0) {
      return {
        ok: true,
        message: 'Based on your age and residency, you appear eligible to apply. Prepare the required documents below.',
      };
    }
    return { ok: false, message: issues.join(' ') };
  };

  const eligibilityResult = evaluateEligibility();

  const handleDownloadChecklist = () => {
    if (!service) return;
    const text = [
      'CIVICDESK OFFICIAL SERVICE & ELIGIBILITY CHECKLIST',
      '==================================================',
      `Service: ${service.name}`,
      `Category: ${service.category}`,
      `Department: ${service.department_name || 'Municipal Services'}`,
      `Fee: ${service.fee_amount} | Processing Time: ${service.processing_time}`,
      '',
      'AGE & RESIDENCY REQUIREMENTS:',
      `  Age: ${service.age_requirement}`,
      `  Residency: ${service.residency_requirement}`,
      `  Income Limit: ${service.income_limit}`,
      ...(service.eligibility_notes ? [`  Note: ${service.eligibility_notes}`] : []),
      '',
      'ELIGIBILITY CRITERIA:',
      ...service.eligibility.map((item, i) => `  [ ] ${i + 1}. ${item}`),
      '',
      'REQUIRED DOCUMENTS:',
      ...service.required_docs.map((item, i) => `  [ ] ${i + 1}. ${item}`),
      '',
      'HOW TO APPLY:',
      ...service.steps.map((item, i) => `  ${i + 1}. ${item}`),
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${service.slug}-checklist.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onToast?.('Eligibility & document checklist downloaded.', 'success');
  };

  const handleApply = async (e) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth?.();
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.applyGovService(service.id, applyForm);
      setSubmittedTicket(res.ticket);
      setService((prev) => (prev ? { ...prev, applications_count: prev.applications_count + 1 } : prev));
      setApplyForm({ location_text: '', ward: user.neighborhood || 'Ward 2 - Civic Core', priority: 'medium', notes: '' });
      onToast?.(`Submitted application ${res.ticket.ticket_no}!`, 'success');
    } catch (err) {
      onToast?.(err.message || 'Could not submit service application.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state" style={{ padding: '60px 24px' }}>
          <div className="spinner" />
          <span>Loading government service details...</span>
        </div>
      </div>
    );
  }

  if (error || !service) {
    return (
      <div className="card">
        <div className="empty-state" style={{ padding: '60px 24px' }}>
          <strong style={{ color: 'var(--text)', fontSize: 17 }}>{error || 'Service not found'}</strong>
          <button className="btn btn-primary btn-sm" onClick={onBack}>
            <ArrowLeft size={14} /> Back to Services Directory
          </button>
        </div>
      </div>
    );
  }

  const mode = MODE_META[service.delivery_mode] || MODE_META.online;
  const ModeIcon = mode.icon;

  return (
    <div>
      <button className="btn btn-ghost btn-sm" onClick={onBack} style={{ marginBottom: 14 }}>
        <ArrowLeft size={15} /> Back to Government Services
      </button>

      {/* Official Blue Service Header Banner */}
      <section className="hero-banner">
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 18, flexWrap: 'wrap' }}>
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: 15,
              background: 'rgba(255,255,255,0.16)',
              border: '1px solid rgba(255,255,255,0.28)',
              display: 'grid',
              placeItems: 'center',
              color: '#fff',
              flexShrink: 0,
            }}
          >
            <ServiceIcon name={service.icon} size={28} />
          </div>
          <div>
            <div className="hero-eyebrow">{service.category}</div>
            <h1 className="hero-title">{service.name}</h1>
            <p className="hero-subtitle">{service.short_description}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
              <span className="db-sync-pill" style={{ marginTop: 0 }}>
                <Clock size={12} /> {service.processing_time}
              </span>
              <span className="db-sync-pill" style={{ marginTop: 0 }}>
                <ShieldCheck size={12} /> Fee: {service.fee_amount}
              </span>
              <span className="db-sync-pill" style={{ marginTop: 0 }}>
                <ModeIcon size={12} /> {mode.label}
              </span>
              <span className="db-sync-pill" style={{ marginTop: 0 }}>
                <Users size={12} /> {service.applications_count} applications
              </span>
            </div>
          </div>
        </div>
        <div className="hero-actions">
          {isAdmin && (
            <button className="btn btn-white" onClick={() => setEditOpen(true)}>
              <Pencil size={15} /> Edit Info (Admin)
            </button>
          )}
          <button className="btn btn-outline-white" onClick={handleDownloadChecklist}>
            <Download size={15} /> Download Checklist
          </button>
        </div>
      </section>

      {/* Age, Residency & Income Eligibility Highlights */}
      <section className="elig-highlights-grid">
        <div className="elig-highlight-card">
          <div className="service-icon-box"><UserCheck size={20} /></div>
          <div>
            <div className="elig-highlight-label">Age Requirement</div>
            <div className="elig-highlight-value">{service.age_requirement || 'All ages welcome'}</div>
            {(service.min_age !== null || service.max_age !== null) && (
              <div className="elig-highlight-sub">
                {service.min_age !== null ? `Min: ${service.min_age} yrs` : 'No minimum'}
                {service.max_age !== null ? ` · Max: ${service.max_age} yrs` : ''}
              </div>
            )}
          </div>
        </div>

        <div className="elig-highlight-card">
          <div className="service-icon-box"><Home size={20} /></div>
          <div>
            <div className="elig-highlight-label">Residency Requirement</div>
            <div className="elig-highlight-value">{service.residency_requirement || 'City resident'}</div>
            <div className="elig-highlight-sub">Verification proof may be requested</div>
          </div>
        </div>

        <div className="elig-highlight-card">
          <div className="service-icon-box"><Wallet size={20} /></div>
          <div>
            <div className="elig-highlight-label">Income Limit</div>
            <div className="elig-highlight-value">{service.income_limit || 'No income restriction'}</div>
            <div className="elig-highlight-sub">Official service fee: {service.fee_amount}</div>
          </div>
        </div>
      </section>

      <div className="service-detail-layout">
        {/* Left Main Content */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Overview */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Service Overview</h3>
              {service.department_name && (
                <span className="ticket-code">{service.department_name}</span>
              )}
            </div>
            <div className="card-body">
              <p style={{ lineHeight: 1.7, color: 'var(--text-secondary)', fontSize: 14.5 }}>
                {service.description}
              </p>
              {service.eligibility_notes && (
                <div className="auth-notice" style={{ marginTop: 14, marginBottom: 0 }}>
                  <Info size={16} style={{ flexShrink: 0 }} />
                  <span><strong>Eligibility Note:</strong> {service.eligibility_notes}</span>
                </div>
              )}
              {service.department_head && (
                <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)', display: 'flex', flexWrap: 'wrap', gap: 18, fontSize: 12.5, color: 'var(--text-muted)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Building2 size={14} color="var(--accent)" />
                    Department Head: <strong style={{ color: 'var(--text)' }}>{service.department_head}</strong>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Clock size={14} color="var(--accent)" />
                    Department SLA: <strong style={{ color: 'var(--text)' }}>{service.department_sla_hours} hours</strong>
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Eligibility Self-Check */}
          <div className="card" style={{ borderLeft: '4px solid var(--accent)' }}>
            <div className="card-header">
              <h3 className="card-title">Quick Eligibility Check</h3>
              <span className="badge" style={{ background: 'var(--accent-soft)', color: 'var(--accent-strong)' }}>Instant Verification</span>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-grid" style={{ alignItems: 'end' }}>
                <div className="field">
                  <label htmlFor="check-age">Your Age (years)</label>
                  <input
                    id="check-age"
                    type="number"
                    min={0}
                    max={120}
                    className="text-input"
                    placeholder="Enter your age (e.g., 32)"
                    value={checkAge}
                    onChange={(e) => setCheckAge(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', height: 37 }}>
                    <input
                      type="checkbox"
                      checked={isResident}
                      onChange={(e) => setIsResident(e.target.checked)}
                    />
                    I meet the city residency requirement
                  </label>
                </div>
              </div>
              {eligibilityResult && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 9,
                    padding: '10px 13px',
                    borderRadius: 10,
                    fontSize: 13,
                    fontWeight: 500,
                    background: eligibilityResult.ok ? 'var(--status-resolved-bg)' : 'var(--status-open-bg)',
                    color: eligibilityResult.ok ? 'var(--status-resolved-fg)' : 'var(--status-open-fg)',
                  }}
                >
                  {eligibilityResult.ok ? <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 1 }} /> : <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />}
                  <span>{eligibilityResult.message}</span>
                </div>
              )}
            </div>
          </div>

          {/* Eligibility Criteria & Required Documents */}
          <div className="detail-two-col">
            <div className="card" style={{ borderTop: '3px solid #059669' }}>
              <div className="card-header">
                <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <CheckCircle2 size={17} color="#059669" />
                  Eligibility Requirements
                </h3>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                {service.eligibility.map((item, idx) => (
                  <div key={idx} className="checklist-row">
                    <CheckCircle2 size={16} color="#059669" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card" style={{ borderTop: '3px solid var(--accent)' }}>
              <div className="card-header">
                <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FileText size={17} color="var(--accent)" />
                  Required Documents
                </h3>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                {service.required_docs.map((doc, idx) => (
                  <div key={idx} className="checklist-row">
                    <span className="doc-num-badge">{idx + 1}</span>
                    <span>{doc}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Application Steps */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">How to Apply (Step-by-Step)</h3>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {service.steps.map((step, idx) => (
                <div key={idx} className="process-step-row">
                  <div className="process-step-num">{idx + 1}</div>
                  <div style={{ fontSize: 14, color: 'var(--text)', lineHeight: 1.5, paddingTop: 4 }}>{step}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Related Services */}
          {related.length > 0 && (
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Related Services in {service.category}</h3>
              <div className="services-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
                {related.map((r) => (
                  <button key={r.id} className="service-card" onClick={() => onSelectService(r.slug)}>
                    <div className="service-icon-box">
                      <ServiceIcon name={r.icon} size={18} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="service-card-title">{r.name}</div>
                      <div className="service-card-sub">{r.fee_amount} · {r.processing_time}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Sticky Apply Card */}
        <aside className="card" style={{ position: 'sticky', top: 88, borderTop: '3px solid var(--accent)' }}>
          <div className="card-header">
            <h3 className="card-title">Apply for This Service</h3>
          </div>
          <div className="card-body">
            {submittedTicket ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'center', padding: '10px 0' }}>
                <div className="service-icon-box" style={{ width: 52, height: 52, margin: '0 auto', background: 'var(--status-resolved-bg)', color: '#059669' }}>
                  <CheckCircle2 size={26} />
                </div>
                <h4 style={{ fontSize: 17 }}>Application Submitted</h4>
                <span className="ticket-code" style={{ margin: '0 auto', fontSize: 13 }}>{submittedTicket.ticket_no}</span>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  Your application has been logged in SQLite and routed to <strong>{service.department_name}</strong>.
                </p>
                <button className="btn btn-primary" onClick={() => onOpenTicket?.(submittedTicket.id)}>
                  Track Application <ArrowRight size={15} />
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => setSubmittedTicket(null)}>
                  Submit Another Request
                </button>
              </div>
            ) : (
              <form onSubmit={handleApply} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  Complete the quick form below to initiate a tracked application directly with <strong>{service.department_name}</strong>.
                </p>

                <div className="field">
                  <label htmlFor="svc-loc">Service Address / Location *</label>
                  <div className="input-with-icon">
                    <MapPin size={15} className="input-icon-left" />
                    <input
                      id="svc-loc"
                      className="text-input"
                      required
                      placeholder="e.g., 412 Oakridge Ave"
                      value={applyForm.location_text}
                      onChange={(e) => setApplyForm({ ...applyForm, location_text: e.target.value })}
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="svc-ward">Ward / District</label>
                  <select
                    id="svc-ward"
                    className="select-input"
                    value={applyForm.ward}
                    onChange={(e) => setApplyForm({ ...applyForm, ward: e.target.value })}
                  >
                    {(meta?.wards || []).map((w) => (
                      <option key={w.id} value={w.id}>{w.id}</option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="svc-notes">Application Details &amp; Document Notes</label>
                  <textarea
                    id="svc-notes"
                    className="textarea-input"
                    style={{ minHeight: 84 }}
                    placeholder="Confirm which required documents you have ready or add any special notes..."
                    value={applyForm.notes}
                    onChange={(e) => setApplyForm({ ...applyForm, notes: e.target.value })}
                  />
                </div>

                <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: '100%', padding: '11px 16px' }}>
                  <Send size={15} />
                  {user ? (submitting ? 'Submitting...' : 'Submit Application') : 'Sign In to Apply'}
                </button>

                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.45 }}>
                  Estimated processing: <strong>{service.processing_time}</strong> · Official fee: <strong>{service.fee_amount}</strong>
                </div>
              </form>
            )}
          </div>
        </aside>
      </div>

      {editOpen && (
        <EditServiceModal
          service={service}
          departments={meta?.departments || []}
          onClose={() => setEditOpen(false)}
          onSaved={(updated) => setService(updated)}
          onToast={onToast}
        />
      )}
    </div>
  );
}
