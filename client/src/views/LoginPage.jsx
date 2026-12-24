import React, { useState } from 'react';
import {
  Landmark,
  ShieldCheck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight,
  User,
  Briefcase,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const EMAIL_RE = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

export default function LoginPage({ onSuccess, onGoRegister, onBackHome, redirectNotice, onToast }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [touched, setTouched] = useState({ email: false, password: false });
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const emailError =
    touched.email && (!email.trim() ? 'Email address is required.' : !EMAIL_RE.test(email.trim()) ? 'Enter a valid email address (e.g. name@civicdesk.gov).' : '');
  const passwordError =
    touched.password && (!password ? 'Password is required.' : password.length < 6 ? 'Password must be at least 6 characters.' : '');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched({ email: true, password: true });
    setServerError('');

    if (!EMAIL_RE.test(email.trim()) || password.length < 6) {
      return;
    }

    setSubmitting(true);
    try {
      const user = await login({ email: email.trim(), password });
      onToast?.(`Signed in as ${user.name}.`, 'success');
      onSuccess?.(user);
    } catch (err) {
      setServerError(err.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (demoEmail, demoPassword, label) => {
    setServerError('');
    setSubmitting(true);
    try {
      const user = await login({ email: demoEmail, password: demoPassword });
      onToast?.(`Signed in as ${label}.`, 'success');
      onSuccess?.(user);
    } catch (err) {
      setServerError(err.message || 'Demo sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      {/* Left Official Blue Government Branding Panel */}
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
              Official Municipal Portal
            </div>
          </div>
        </div>

        <h1 className="auth-hero-heading">Secure Access to City Services &amp; Your Civic Account</h1>
        <p className="auth-hero-copy">
          Track submitted service requests, manage personal tasks, schedule civic reminders, and store verified permits &amp; certificates in one protected workspace.
        </p>

        <div className="auth-trust-list">
          <div className="auth-trust-item">
            <CheckCircle2 size={17} color="#7DD3FC" />
            <span>Bcrypt-hashed passwords &amp; signed HS256 JWT sessions</span>
          </div>
          <div className="auth-trust-item">
            <CheckCircle2 size={17} color="#7DD3FC" />
            <span>Instant server-side session revocation on logout</span>
          </div>
          <div className="auth-trust-item">
            <CheckCircle2 size={17} color="#7DD3FC" />
            <span>Protected private pages for Tasks, Profile &amp; Admin</span>
          </div>
        </div>

        <div className="auth-hero-footer">
          <ShieldCheck size={14} />
          <span>256-bit style hardened headers · Rate-limited login protection</span>
        </div>
      </aside>

      {/* Right Crisp White Form Panel */}
      <main className="auth-form-panel">
        <div className="auth-card">
          <div style={{ marginBottom: 22 }}>
            <h2 style={{ fontSize: 24, fontWeight: 800 }}>Sign in to CivicDesk</h2>
            <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 4 }}>
              Enter your registered email and password to continue.
            </p>
          </div>

          {redirectNotice && (
            <div className="auth-notice">
              <AlertCircle size={16} />
              <span>{redirectNotice}</span>
            </div>
          )}

          {serverError && (
            <div className="error-banner" role="alert" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="field">
              <label htmlFor="login-email">Email Address</label>
              <div className="input-with-icon">
                <Mail size={16} className="input-icon-left" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  className={`text-input ${emailError ? 'input-invalid' : ''}`}
                  placeholder="you@civicdesk.gov"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                  aria-invalid={Boolean(emailError)}
                />
              </div>
              {emailError && <span className="field-error">{emailError}</span>}
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon-left" />
                <input
                  id="login-password"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="current-password"
                  className={`text-input ${passwordError ? 'input-invalid' : ''}`}
                  style={{ paddingRight: 40 }}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                  aria-invalid={Boolean(passwordError)}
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
              {passwordError && <span className="field-error">{passwordError}</span>}
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{ width: '100%', padding: '12px 16px', fontSize: 14.5 }}
            >
              {submitting ? 'Signing in...' : 'Sign In Securely'}
              {!submitting && <ArrowRight size={16} />}
            </button>
          </form>

          <p className="auth-switch-text">
            New citizen to CivicDesk?{' '}
            <button type="button" className="auth-inline-link" onClick={onGoRegister}>
              Create an account
            </button>
          </p>

          <div className="auth-divider">
            <span>Quick Demo Access</span>
          </div>

          <div className="demo-roles">
            <button
              type="button"
              className="demo-role-btn"
              disabled={submitting}
              onClick={() => quickLogin('citizen@civicdesk.gov', 'citizen123', 'Citizen Maya Patel')}
            >
              <User size={16} color="var(--accent)" style={{ marginBottom: 4 }} />
              <div className="demo-role-title">Citizen</div>
              <div className="demo-role-sub">citizen@civicdesk.gov</div>
            </button>
            <button
              type="button"
              className="demo-role-btn"
              disabled={submitting}
              onClick={() => quickLogin('officer@civicdesk.gov', 'officer123', 'Officer Marcus Vance')}
            >
              <Briefcase size={16} color="#1D4ED8" style={{ marginBottom: 4 }} />
              <div className="demo-role-title">Officer</div>
              <div className="demo-role-sub">officer@civicdesk.gov</div>
            </button>
            <button
              type="button"
              className="demo-role-btn"
              disabled={submitting}
              onClick={() => quickLogin('admin@civicdesk.gov', 'admin123', 'Director Claire Bennett')}
            >
              <ShieldCheck size={16} color="#0F4C81" style={{ marginBottom: 4 }} />
              <div className="demo-role-title">Admin</div>
              <div className="demo-role-sub">admin@civicdesk.gov</div>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
