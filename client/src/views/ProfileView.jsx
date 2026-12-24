import React, { useEffect, useState } from 'react';
import {
  User,
  FileText,
  CheckSquare,
  FolderOpen,
  Calendar,
  Save,
  LogOut,
  LogIn,
  ShieldCheck,
  Sun,
  Moon,
  ArrowRight,
  Phone,
  MapPin,
  Mail,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Avatar, RoleBadge } from '../components/Badges.jsx';

export default function ProfileView({
  meta,
  theme,
  onToggleTheme,
  onNavigate,
  onOpenMyTickets,
  onRequireAuth,
  onToast,
}) {
  const { user, updateProfile, logout } = useAuth();
  const [summary, setSummary] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', neighborhood: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        phone: user.phone || '',
        neighborhood: user.neighborhood || 'Ward 2 - Civic Core',
      });
      api.profileSummary()
        .then((res) => setSummary(res.summary))
        .catch(() => setSummary(null));
    } else {
      setSummary(null);
    }
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile(form);
      onToast?.('Profile details saved.', 'success');
    } catch (err) {
      onToast?.(err.message || 'Could not update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div>
        <div className="page-header">
          <div>
            <h1 className="page-title">Profile & Account</h1>
            <p className="page-subtitle">Manage your citizen account, preferences, and municipal activity.</p>
          </div>
        </div>
        <div className="card">
          <div className="empty-state" style={{ padding: '60px 24px' }}>
            <div className="service-icon-box" style={{ width: 58, height: 58 }}>
              <User size={28} />
            </div>
            <h3 style={{ fontSize: 19 }}>Sign in to manage your profile</h3>
            <p style={{ maxWidth: 420, color: 'var(--text-secondary)' }}>
              Access your submitted service requests, personal tasks, uploaded documents, and contact preferences.
            </p>
            <button className="btn btn-primary" onClick={onRequireAuth}>
              <LogIn size={16} /> Sign In / Register
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Blue Government Profile Hero */}
      <section className="hero-banner" style={{ alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
          <Avatar name={user.name} color="#1D4ED8" size={68} />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 className="hero-title" style={{ fontSize: 24 }}>{user.name}</h1>
              <RoleBadge role={user.role} />
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 8, fontSize: 13, color: 'rgba(255,255,255,0.88)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Mail size={14} /> {user.email}
              </span>
              {user.phone && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Phone size={14} /> {user.phone}
                </span>
              )}
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <MapPin size={14} /> {user.neighborhood || 'Ward 2 - Civic Core'}
              </span>
            </div>
          </div>
        </div>
        <div className="hero-actions">
          <button
            className="btn btn-outline-white"
            onClick={() => {
              logout();
              onToast?.('Signed out of CivicDesk.', 'info');
            }}
          >
            <LogOut size={15} /> Sign Out
          </button>
        </div>
      </section>

      {/* Connected Account Summary Cards */}
      <section className="kpi-grid">
        <button className="kpi-card" style={{ textAlign: 'left', border: '1px solid var(--border)', borderTop: '3px solid var(--accent)' }} onClick={onOpenMyTickets}>
          <div className="kpi-top">
            <span className="kpi-label">My Service Requests</span>
            <div className="kpi-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
              <FileText size={18} />
            </div>
          </div>
          <div className="kpi-value">{summary?.ticketsReported ?? 0}</div>
          <div className="kpi-meta">View reported tickets <ArrowRight size={13} /></div>
        </button>

        <button className="kpi-card" style={{ textAlign: 'left', border: '1px solid var(--border)', borderTop: '3px solid #1D4ED8' }} onClick={() => onNavigate('tasks')}>
          <div className="kpi-top">
            <span className="kpi-label">Open Tasks</span>
            <div className="kpi-icon" style={{ background: 'var(--status-progress-bg)', color: 'var(--status-progress-fg)' }}>
              <CheckSquare size={18} />
            </div>
          </div>
          <div className="kpi-value">{summary?.tasksOpen ?? 0}</div>
          <div className="kpi-meta">{summary?.tasksCompleted ?? 0} completed <ArrowRight size={13} /></div>
        </button>

        <button className="kpi-card" style={{ textAlign: 'left', border: '1px solid var(--border)', borderTop: '3px solid #0284C7' }} onClick={() => onNavigate('calendar')}>
          <div className="kpi-top">
            <span className="kpi-label">Upcoming Events</span>
            <div className="kpi-icon" style={{ background: 'var(--prio-medium-bg)', color: 'var(--prio-medium-fg)' }}>
              <Calendar size={18} />
            </div>
          </div>
          <div className="kpi-value">{summary?.upcomingEvents ?? 0}</div>
          <div className="kpi-meta">Open Civic Calendar <ArrowRight size={13} /></div>
        </button>

        <button className="kpi-card" style={{ textAlign: 'left', border: '1px solid var(--border)', borderTop: '3px solid #059669' }} onClick={() => onNavigate('documents')}>
          <div className="kpi-top">
            <span className="kpi-label">Vault Documents</span>
            <div className="kpi-icon" style={{ background: 'var(--status-resolved-bg)', color: 'var(--status-resolved-fg)' }}>
              <FolderOpen size={18} />
            </div>
          </div>
          <div className="kpi-value">{summary?.documentsCount ?? 0}</div>
          <div className="kpi-meta">Open Documents <ArrowRight size={13} /></div>
        </button>
      </section>

      <div className="overview-grid">
        {/* Editable Profile Form */}
        <form className="card" onSubmit={handleSave}>
          <div className="card-header">
            <h3 className="card-title">Personal Information</h3>
            <ShieldCheck size={17} color="var(--accent)" />
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="prof-name">Full Name</label>
                <input
                  id="prof-name"
                  className="text-input"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="prof-email">Email Address</label>
                <input id="prof-email" className="text-input" value={user.email} disabled style={{ opacity: 0.7 }} />
              </div>
              <div className="field">
                <label htmlFor="prof-phone">Phone Number</label>
                <input
                  id="prof-phone"
                  className="text-input"
                  placeholder="555-0199"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="prof-ward">Home Ward / District</label>
                <select
                  id="prof-ward"
                  className="select-input"
                  value={form.neighborhood}
                  onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
                >
                  {(meta?.wards || []).map((w) => (
                    <option key={w.id} value={w.id}>{w.id}</option>
                  ))}
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 6 }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Save size={15} /> {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>

        {/* Preferences & Connected Workspace Shortcuts */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Preferences & Shortcuts</h3>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderRadius: 10, background: 'var(--surface-muted)', border: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {theme === 'light' ? <Sun size={18} color="var(--accent)" /> : <Moon size={18} color="var(--accent)" />}
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>Portal Theme</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Currently {theme === 'light' ? 'Blue & White (Light)' : 'Deep Navy (Dark)'}
                  </div>
                </div>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={onToggleTheme}>
                Switch
              </button>
            </div>

            <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', marginTop: 4 }}>
              Quick Navigation
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
              <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('overview')}>Dashboard</button>
              <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('issues')}>Services</button>
              <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('calendar')}>Calendar</button>
              <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('tasks')}>My Tasks</button>
              <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('documents')}>Documents</button>
              <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('map')}>Ward Map</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
