import React, { useState } from 'react';
import { X, Landmark, ShieldCheck, User, Briefcase } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthModal({ open, onClose, initialMode = 'login', onToast }) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    neighborhood: 'Ward 2 - Civic Core',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const user = await login({ email: form.email, password: form.password });
        onToast?.(`Welcome back, ${user.name}!`, 'success');
      } else {
        const user = await register(form);
        onToast?.(`Account created for ${user.name}.`, 'success');
      }
      onClose();
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (email, password, label) => {
    setError('');
    setSubmitting(true);
    try {
      await login({ email, password });
      onToast?.(`Signed in as ${label}.`, 'success');
      onClose();
    } catch (err) {
      setError(err.message || 'Demo login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <div className="brand-mark" style={{ width: 36, height: 36 }}>
              <Landmark size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: 17 }}>{mode === 'login' ? 'Sign in to CivicDesk' : 'Create Citizen Account'}</h3>
              <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {mode === 'login' ? 'Official municipal service & reporting portal' : 'Submit requests and receive live resolution alerts'}
              </p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="segmented" style={{ width: '100%' }}>
              <button
                type="button"
                className={mode === 'login' ? 'active' : ''}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                className={mode === 'register' ? 'active' : ''}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
              >
                Register
              </button>
            </div>

            {error && <div className="error-banner">{error}</div>}

            {mode === 'register' && (
              <div className="field">
                <label htmlFor="auth-name">Full Name</label>
                <input
                  id="auth-name"
                  className="text-input"
                  required
                  placeholder="Alex Rivera"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="auth-email">Email Address</label>
              <input
                id="auth-email"
                type="email"
                className="text-input"
                required
                placeholder="you@civicdesk.gov"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                className="text-input"
                required
                minLength={6}
                placeholder="••••••••"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>

            {mode === 'register' && (
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="auth-phone">Phone (optional)</label>
                  <input
                    id="auth-phone"
                    className="text-input"
                    placeholder="555-0199"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="auth-ward">Home Ward</label>
                  <select
                    id="auth-ward"
                    className="select-input"
                    value={form.neighborhood}
                    onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
                  >
                    <option>Ward 1 - Northgate</option>
                    <option>Ward 2 - Civic Core</option>
                    <option>Ward 3 - Eastbrook</option>
                    <option>Ward 4 - Riverside</option>
                    <option>Ward 5 - Midtown</option>
                    <option>Ward 6 - Southpark</option>
                  </select>
                </div>
              </div>
            )}

            <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: '100%', padding: '11px 16px' }}>
              {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In to Portal' : 'Create Citizen Account'}
            </button>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, marginTop: 2 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                Quick Demo Accounts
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
                  <div className="demo-role-sub">Report & Track</div>
                </button>
                <button
                  type="button"
                  className="demo-role-btn"
                  disabled={submitting}
                  onClick={() => quickLogin('officer@civicdesk.gov', 'officer123', 'Officer Marcus Vance')}
                >
                  <Briefcase size={16} color="#1D4ED8" style={{ marginBottom: 4 }} />
                  <div className="demo-role-title">Officer</div>
                  <div className="demo-role-sub">Triage & Resolve</div>
                </button>
                <button
                  type="button"
                  className="demo-role-btn"
                  disabled={submitting}
                  onClick={() => quickLogin('admin@civicdesk.gov', 'admin123', 'Director Claire Bennett')}
                >
                  <ShieldCheck size={16} color="#0F4C81" style={{ marginBottom: 4 }} />
                  <div className="demo-role-title">Admin</div>
                  <div className="demo-role-sub">Full Access</div>
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
