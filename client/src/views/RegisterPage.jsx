import React, { useMemo, useState } from 'react';
import {
  Landmark,
  ShieldCheck,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Phone,
  ArrowLeft,
  ArrowRight,
  Check,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const EMAIL_RE = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;
const PHONE_RE = /^[+\d\s()\-]{7,20}$/;

const WARDS = [
  'Ward 1 - Northgate',
  'Ward 2 - Civic Core',
  'Ward 3 - Eastbrook',
  'Ward 4 - Riverside',
  'Ward 5 - Midtown',
  'Ward 6 - Southpark',
];

function evaluatePassword(pwd) {
  return [
    { key: 'len', label: 'At least 8 characters', ok: pwd.length >= 8 },
    { key: 'upper', label: 'One uppercase letter (A–Z)', ok: /[A-Z]/.test(pwd) },
    { key: 'lower', label: 'One lowercase letter (a–z)', ok: /[a-z]/.test(pwd) },
    { key: 'num', label: 'One number (0–9)', ok: /[0-9]/.test(pwd) },
    { key: 'spec', label: 'One special character (!@#$...)', ok: /[^A-Za-z0-9]/.test(pwd) },
  ];
}

export default function RegisterPage({ onSuccess, onGoLogin, onBackHome, onToast }) {
  const { register } = useAuth();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    neighborhood: 'Ward 2 - Civic Core',
    password: '',
    confirmPassword: '',
  });
  const [touched, setTouched] = useState({});
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const checks = useMemo(() => evaluatePassword(form.password), [form.password]);
  const passedCount = checks.filter((c) => c.ok).length;
  const allChecksPass = passedCount === checks.length;

  const strengthLabel = passedCount <= 2 ? 'Weak' : passedCount <= 4 ? 'Moderate' : 'Strong';
  const strengthColor = passedCount <= 2 ? '#DC2626' : passedCount <= 4 ? '#D97706' : '#059669';

  const errors = {
    name:
      !form.name.trim()
        ? 'Full name is required.'
        : form.name.trim().length < 2
          ? 'Enter at least 2 characters.'
          : '',
    email:
      !form.email.trim()
        ? 'Email address is required.'
        : !EMAIL_RE.test(form.email.trim())
          ? 'Enter a valid email address.'
          : '',
    phone:
      form.phone.trim() && !PHONE_RE.test(form.phone.trim())
        ? 'Enter a valid phone number (7–20 digits).'
        : '',
    password: !allChecksPass ? 'Please meet all password strength requirements below.' : '',
    confirmPassword:
      !form.confirmPassword
        ? 'Please confirm your password.'
        : form.confirmPassword !== form.password
          ? 'Passwords do not match.'
          : '',
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched({ name: true, email: true, phone: true, password: true, confirmPassword: true });
    setServerError('');

    if (Object.values(errors).some(Boolean)) {
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        neighborhood: form.neighborhood,
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      onToast?.(`Welcome to CivicDesk, ${user.name}!`, 'success');
      onSuccess?.(user);
    } catch (err) {
      setServerError(err.message || 'Could not create your account.');
    } finally {
      setSubmitting(false);
    }
  };

  const setField = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));
  const markTouched = (key) => setTouched((prev) => ({ ...prev, [key]: true }));

  return (
    <div className="auth-page">
      {/* Left Official Blue Panel */}
      <aside className="auth-hero-panel">
        <button type="button" className="auth-back-link" onClick={onBackHome}>
          <ArrowLeft size={15} /> Back to CivicDesk Portal
        </button>

        <div className="auth-brand-block">
          <div className="brand-mark" style={{ width: 52, height: 52, borderRadius: 14 }}>
            <Landmark size={28} />
          </div>
          <div>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#fff', fontFamily: 'var(--font-display)', lineHeight: 1.1 }}>
              CivicDesk
            </div>
            <div style={{ fontSize: 12, color: '#BAE6FD', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', marginTop: 3 }}>
              Citizen Enrollment
            </div>
          </div>
        </div>

        <h1 className="auth-hero-heading">Create Your Official Resident Portal Account</h1>
        <p className="auth-hero-copy">
          Join your neighbors to report civic issues, receive real-time status notifications, manage personal reminders, and access verified municipal permits and receipts.
        </p>

        <div className="auth-trust-list">
          <div className="auth-trust-item">
            <CheckCircle2 size={17} color="#7DD3FC" />
            <span>Free resident access to all 6 municipal departments</span>
          </div>
          <div className="auth-trust-item">
            <CheckCircle2 size={17} color="#7DD3FC" />
            <span>Strong password policy enforced on client &amp; server</span>
          </div>
          <div className="auth-trust-item">
            <CheckCircle2 size={17} color="#7DD3FC" />
            <span>Private account isolation for Tasks &amp; Documents</span>
          </div>
        </div>

        <div className="auth-hero-footer">
          <ShieldCheck size={14} />
          <span>Your personal contact details are never shared publicly</span>
        </div>
      </aside>

      {/* Right Crisp White Registration Form */}
      <main className="auth-form-panel">
        <div className="auth-card" style={{ maxWidth: 490 }}>
          <div style={{ marginBottom: 18 }}>
            <h2 style={{ fontSize: 23, fontWeight: 800 }}>Create Citizen Account</h2>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
              All fields marked with * are required for secure registration.
            </p>
          </div>

          {serverError && (
            <div className="error-banner" role="alert" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            <div className="field">
              <label htmlFor="reg-name">Full Name *</label>
              <div className="input-with-icon">
                <User size={16} className="input-icon-left" />
                <input
                  id="reg-name"
                  className={`text-input ${touched.name && errors.name ? 'input-invalid' : ''}`}
                  placeholder="Alex Rivera"
                  autoComplete="name"
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  onBlur={() => markTouched('name')}
                />
              </div>
              {touched.name && errors.name && <span className="field-error">{errors.name}</span>}
            </div>

            <div className="field">
              <label htmlFor="reg-email">Email Address *</label>
              <div className="input-with-icon">
                <Mail size={16} className="input-icon-left" />
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  className={`text-input ${touched.email && errors.email ? 'input-invalid' : ''}`}
                  placeholder="alex.rivera@example.com"
                  value={form.email}
                  onChange={(e) => setField('email', e.target.value)}
                  onBlur={() => markTouched('email')}
                />
              </div>
              {touched.email && errors.email && <span className="field-error">{errors.email}</span>}
            </div>

            <div className="form-grid">
              <div className="field">
                <label htmlFor="reg-phone">Phone (optional)</label>
                <div className="input-with-icon">
                  <Phone size={15} className="input-icon-left" />
                  <input
                    id="reg-phone"
                    autoComplete="tel"
                    className={`text-input ${touched.phone && errors.phone ? 'input-invalid' : ''}`}
                    placeholder="555-0199"
                    value={form.phone}
                    onChange={(e) => setField('phone', e.target.value)}
                    onBlur={() => markTouched('phone')}
                  />
                </div>
                {touched.phone && errors.phone && <span className="field-error">{errors.phone}</span>}
              </div>

              <div className="field">
                <label htmlFor="reg-ward">Home Ward</label>
                <select
                  id="reg-ward"
                  className="select-input"
                  value={form.neighborhood}
                  onChange={(e) => setField('neighborhood', e.target.value)}
                >
                  {WARDS.map((w) => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="reg-password">Password *</label>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon-left" />
                <input
                  id="reg-password"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  className={`text-input ${touched.password && errors.password ? 'input-invalid' : ''}`}
                  style={{ paddingRight: 40 }}
                  placeholder="Create a strong password"
                  value={form.password}
                  onChange={(e) => setField('password', e.target.value)}
                  onBlur={() => markTouched('password')}
                />
                <button
                  type="button"
                  className="input-icon-right"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                >
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              {/* Password Strength Meter & Checklist */}
              {(form.password || touched.password) && (
                <div className="pwd-strength-box">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 6 }}>
                    <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Password strength</span>
                    <strong style={{ color: strengthColor }}>{strengthLabel}</strong>
                  </div>
                  <div className="progress-track" style={{ height: 6, marginBottom: 8 }}>
                    <div
                      className="progress-fill"
                      style={{ width: `${(passedCount / checks.length) * 100}%`, background: strengthColor }}
                    />
                  </div>
                  <div className="pwd-checklist">
                    {checks.map((c) => (
                      <div key={c.key} className={`pwd-check-item ${c.ok ? 'ok' : ''}`}>
                        <Check size={12} />
                        <span>{c.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="field">
              <label htmlFor="reg-confirm">Confirm Password *</label>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon-left" />
                <input
                  id="reg-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  className={`text-input ${touched.confirmPassword && errors.confirmPassword ? 'input-invalid' : ''}`}
                  style={{ paddingRight: 40 }}
                  placeholder="Re-enter your password"
                  value={form.confirmPassword}
                  onChange={(e) => setField('confirmPassword', e.target.value)}
                  onBlur={() => markTouched('confirmPassword')}
                />
                <button
                  type="button"
                  className="input-icon-right"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {touched.confirmPassword && errors.confirmPassword && (
                <span className="field-error">{errors.confirmPassword}</span>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{ width: '100%', padding: '12px 16px', fontSize: 14.5, marginTop: 4 }}
            >
              {submitting ? 'Creating Account...' : 'Create Citizen Account'}
              {!submitting && <ArrowRight size={16} />}
            </button>
          </form>

          <p className="auth-switch-text">
            Already have a CivicDesk account?{' '}
            <button type="button" className="auth-inline-link" onClick={onGoLogin}>
              Sign in here
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
