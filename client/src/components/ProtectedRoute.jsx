import React from 'react';
import { Lock, ShieldAlert, LogIn, UserPlus, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({
  children,
  requiredRole,
  pageTitle = 'Private Page',
  onGoLogin,
  onGoRegister,
  onGoHome,
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state" style={{ padding: '56px 24px' }}>
          <div className="spinner" />
          <span>Verifying secure session...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="card" style={{ maxWidth: 560, margin: '36px auto', textAlign: 'center' }}>
        <div className="card-body" style={{ padding: '44px 28px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <div className="service-icon-box" style={{ width: 60, height: 60, borderRadius: 16 }}>
            <Lock size={28} />
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>Authentication Required</h2>
          <p style={{ color: 'var(--text-secondary)', maxWidth: 420, lineHeight: 1.55 }}>
            <strong>{pageTitle}</strong> is a protected user page. Please sign in or create a citizen account to access your private records.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 6 }}>
            <button className="btn btn-primary" onClick={onGoLogin}>
              <LogIn size={16} /> Sign In
            </button>
            <button className="btn btn-secondary" onClick={onGoRegister}>
              <UserPlus size={16} /> Register Account
            </button>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onGoHome} style={{ marginTop: 4 }}>
            <ArrowLeft size={14} /> Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (requiredRole && user.role !== requiredRole && !(requiredRole === 'staff' && user.role === 'admin')) {
    return (
      <div className="card" style={{ maxWidth: 560, margin: '36px auto', textAlign: 'center' }}>
        <div className="card-body" style={{ padding: '44px 28px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <div className="service-icon-box" style={{ width: 60, height: 60, borderRadius: 16, background: 'var(--status-open-bg)', color: 'var(--status-open-fg)' }}>
            <ShieldAlert size={28} />
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>Access Restricted</h2>
          <p style={{ color: 'var(--text-secondary)', maxWidth: 420, lineHeight: 1.55 }}>
            Your current role (<strong>{user.role}</strong>) does not have permission to view <strong>{pageTitle}</strong>. Administrator privileges are required.
          </p>
          <button className="btn btn-primary" onClick={onGoHome}>
            <ArrowLeft size={16} /> Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return children;
}
