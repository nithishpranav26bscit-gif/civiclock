import React, { useCallback, useEffect, useState } from 'react';
import {
  Landmark,
  LayoutDashboard,
  Briefcase,
  Calendar,
  CheckSquare,
  FolderOpen,
  User,
  Map,
  BarChart3,
  Megaphone,
  ShieldCheck,
  Plus,
  Search,
  Bell,
  Sun,
  Moon,
  LogOut,
  LogIn,
  Menu,
  X,
  CheckCheck,
} from 'lucide-react';
import { api } from './api.js';
import { useAuth } from './context/AuthContext.jsx';
import { Avatar, ToastContainer } from './components/Badges.jsx';
import AuthModal from './components/AuthModal.jsx';
import ReportIssueModal from './components/ReportIssueModal.jsx';
import IssueDetailDrawer from './components/IssueDetailDrawer.jsx';
import OverviewView from './views/OverviewView.jsx';
import IssuesView from './views/IssuesView.jsx';
import MapView from './views/MapView.jsx';
import AnalyticsView from './views/AnalyticsView.jsx';
import UpdatesView from './views/UpdatesView.jsx';
import AdminView from './views/AdminView.jsx';
import CalendarView from './views/CalendarView.jsx';
import TasksView from './views/TasksView.jsx';
import DocumentsView from './views/DocumentsView.jsx';
import ProfileView from './views/ProfileView.jsx';
import { timeAgo } from './utils/format.js';

export default function App() {
  const {
    user,
    isStaff,
    isAdmin,
    logout,
    notifications,
    unreadCount,
    markAllRead,
    markRead,
    refreshNotifications,
  } = useAuth();

  const [view, setView] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('civicdesk_theme') || 'light');
  const [meta, setMeta] = useState({ departments: [], categories: [], wards: [] });
  const [issues, setIssues] = useState([]);
  const [issuesLoading, setIssuesLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);
  const [announcements, setAnnouncements] = useState([]);
  const [staffUsers, setStaffUsers] = useState([]);

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({
    status: 'all',
    priority: 'all',
    category: 'all',
    ward: 'all',
    department_id: 'all',
    scope: 'all',
    sort: 'newest',
  });

  const [selectedIssueId, setSelectedIssueId] = useState(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('civicdesk_theme', theme);
  }, [theme]);

  const loadMeta = useCallback(async () => {
    try {
      const data = await api.meta();
      setMeta(data);
    } catch {
      // handled silently on first boot
    }
  }, []);

  const loadCoreData = useCallback(async () => {
    try {
      const [aData, annData] = await Promise.all([api.analytics(), api.listAnnouncements()]);
      setAnalytics(aData);
      setAnnouncements(annData.announcements || []);
    } catch {
      // ignore transient errors
    }
  }, []);

  const loadIssues = useCallback(async () => {
    setIssuesLoading(true);
    try {
      const data = await api.listIssues({ ...filters, search: search.trim(), limit: 150 });
      setIssues(data.issues || []);
    } catch (err) {
      addToast(err.message || 'Could not load service requests.', 'error');
    } finally {
      setIssuesLoading(false);
    }
  }, [filters, search, addToast]);

  useEffect(() => {
    loadMeta();
    loadCoreData();
  }, [loadMeta, loadCoreData]);

  useEffect(() => {
    const timer = setTimeout(loadIssues, 120);
    return () => clearTimeout(timer);
  }, [loadIssues, user]);

  useEffect(() => {
    if (isStaff) {
      api.listUsers({ role: 'assignees' })
        .then((res) => setStaffUsers(res.users || []))
        .catch(() => setStaffUsers([]));
    } else {
      setStaffUsers([]);
    }
  }, [isStaff]);

  const handleRefreshAll = useCallback(async () => {
    await Promise.all([loadIssues(), loadCoreData(), refreshNotifications()]);
  }, [loadIssues, loadCoreData, refreshNotifications]);

  const handleOpenReport = () => {
    if (!user) {
      addToast('Please sign in to submit a civic service request.', 'info');
      setAuthOpen(true);
      return;
    }
    setReportOpen(true);
  };

  const handleUpvote = async (issueId) => {
    if (!user) {
      addToast('Sign in to support and prioritize civic issues.', 'info');
      setAuthOpen(true);
      return;
    }
    try {
      const res = await api.toggleUpvote(issueId);
      setIssues((prev) =>
        prev.map((i) =>
          i.id === issueId ? { ...i, has_upvoted: res.has_upvoted, upvotes_count: res.upvotes_count } : i
        )
      );
    } catch (err) {
      addToast(err.message || 'Could not update vote.', 'error');
    }
  };

  const handleNavigate = (nextView) => {
    setView(nextView);
    setSidebarOpen(false);
    setNotifOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFilterByCategory = (categoryKey) => {
    setFilters((prev) => ({ ...prev, category: categoryKey, status: 'all' }));
    handleNavigate('issues');
  };

  const activeCount = analytics?.summary?.active ?? 0;

  // Primary 6 connected navigation items (Sidebar + Bottom Nav)
  const primaryNavItems = [
    { key: 'overview', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard },
    { key: 'issues', label: 'Services', shortLabel: 'Services', icon: Briefcase, badge: activeCount > 0 ? activeCount : null },
    { key: 'calendar', label: 'Calendar', shortLabel: 'Calendar', icon: Calendar },
    { key: 'tasks', label: 'My Tasks', shortLabel: 'Tasks', icon: CheckSquare },
    { key: 'documents', label: 'Documents', shortLabel: 'Docs', icon: FolderOpen },
    { key: 'profile', label: 'Profile', shortLabel: 'Profile', icon: User },
  ];

  // Secondary civic portal tools (Sidebar)
  const civicTools = [
    { key: 'map', label: 'City Ward Map', icon: Map },
    { key: 'analytics', label: 'Analytics & SLA', icon: BarChart3 },
    { key: 'updates', label: 'Public Notices', icon: Megaphone, badge: announcements.length > 0 ? announcements.length : null },
  ];

  return (
    <div className="app-shell">
      <div className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`} onClick={() => setSidebarOpen(false)} />

      {/* Clean Official Blue Sidebar Navigation */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Main navigation">
        <div className="sidebar-brand">
          <div className="brand-mark">
            <Landmark size={21} />
          </div>
          <div>
            <div className="brand-title">CivicDesk</div>
            <div className="brand-subtitle">City Services Portal</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Main Menu</div>
          {primaryNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                className={`nav-item ${view === item.key ? 'active' : ''}`}
                onClick={() => handleNavigate(item.key)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.badge !== null && item.badge !== undefined && (
                  <span className="nav-badge">{item.badge}</span>
                )}
              </button>
            );
          })}

          <div className="nav-section-label">Civic Tools</div>
          {civicTools.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                className={`nav-item ${view === item.key ? 'active' : ''}`}
                onClick={() => handleNavigate(item.key)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.badge !== null && item.badge !== undefined && (
                  <span className="nav-badge">{item.badge}</span>
                )}
              </button>
            );
          })}

          {isAdmin && (
            <>
              <div className="nav-section-label">Administration</div>
              <button
                className={`nav-item ${view === 'admin' ? 'active' : ''}`}
                onClick={() => handleNavigate('admin')}
              >
                <ShieldCheck size={18} />
                <span>Admin Console</span>
              </button>
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <button className="sidebar-cta" onClick={handleOpenReport}>
            <Plus size={17} />
            Report New Issue
          </button>

          {user ? (
            <div className="sidebar-user-card">
              <Avatar name={user.name} color={user.avatar_color} size={34} />
              <div className="sidebar-user-info">
                <div className="sidebar-user-name">{user.name}</div>
                <div className="sidebar-user-role">{user.role === 'staff' ? 'Staff Officer' : user.role}</div>
              </div>
              <button
                className="icon-btn"
                style={{ width: 30, height: 30, background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff' }}
                onClick={() => {
                  logout();
                  addToast('Signed out of CivicDesk.', 'info');
                }}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <button
              className="nav-item"
              style={{ marginTop: 10, justifyContent: 'center', background: 'rgba(255,255,255,0.09)', color: '#fff' }}
              onClick={() => setAuthOpen(true)}
            >
              <LogIn size={16} />
              <span>Sign In / Register</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-area">
        <div className="gov-banner">
          <div className="gov-banner-left">
            <ShieldCheck size={13} />
            <span>An official municipal digital service desk · Powered by SQLite &amp; CivicDesk API</span>
          </div>
          <span className="gov-banner-right">24/7 Non-Emergency Requests · Call 911 for emergencies</span>
        </div>

        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu-btn" onClick={() => setSidebarOpen((v) => !v)} aria-label="Toggle navigation menu">
              {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div className="global-search">
              <Search size={16} />
              <input
                type="search"
                placeholder="Search tickets, streets, wards (e.g. CD-2026)..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (view === 'overview' && e.target.value.trim().length >= 2) {
                    setView('issues');
                  }
                }}
                aria-label="Search service requests"
              />
            </div>
          </div>

          <div className="topbar-right">
            <button
              className="icon-btn"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              aria-label="Toggle color theme"
            >
              {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
            </button>

            {user && (
              <div className="popover-anchor">
                <button
                  className="icon-btn"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Notifications"
                >
                  <Bell size={17} />
                  {unreadCount > 0 && <span className="dot-badge">{unreadCount}</span>}
                </button>
                {notifOpen && (
                  <div className="popover">
                    <div className="card-header" style={{ padding: '12px 14px' }}>
                      <strong style={{ fontSize: 13.5 }}>Notifications</strong>
                      {unreadCount > 0 && (
                        <button className="btn btn-ghost btn-sm" onClick={markAllRead}>
                          <CheckCheck size={13} /> Mark all read
                        </button>
                      )}
                    </div>
                    <div style={{ maxHeight: 320, overflowY: 'auto' }}>
                      {notifications.length === 0 ? (
                        <div style={{ padding: 22, textAlign: 'center', fontSize: 12.5, color: 'var(--text-muted)' }}>
                          You are all caught up.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            className={`notif-item ${!n.is_read ? 'unread' : ''}`}
                            onClick={() => {
                              if (!n.is_read) markRead(n.id);
                              if (n.issue_id) setSelectedIssueId(n.issue_id);
                              setNotifOpen(false);
                            }}
                          >
                            <div style={{ flex: 1 }}>
                              <div style={{ fontWeight: 700, fontSize: 12.5 }}>{n.title}</div>
                              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{n.message}</div>
                              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{timeAgo(n.created_at)}</div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {!user && (
              <button className="btn btn-primary btn-sm" onClick={() => setAuthOpen(true)}>
                <LogIn size={14} /> Sign In
              </button>
            )}
          </div>
        </header>

        <main className="page-content">
          {view === 'overview' && (
            <OverviewView
              analytics={analytics}
              issues={issues}
              announcements={announcements}
              meta={meta}
              onOpenReport={handleOpenReport}
              onNavigate={handleNavigate}
              onSelectIssue={setSelectedIssueId}
              onFilterByCategory={handleFilterByCategory}
            />
          )}

          {view === 'issues' && (
            <IssuesView
              issues={issues}
              loading={issuesLoading}
              meta={meta}
              filters={filters}
              onFiltersChange={setFilters}
              onSelectIssue={setSelectedIssueId}
              onOpenReport={handleOpenReport}
              onUpvote={handleUpvote}
              onToast={addToast}
            />
          )}

          {view === 'map' && (
            <MapView
              issues={issues}
              meta={meta}
              onSelectIssue={setSelectedIssueId}
              onOpenReport={handleOpenReport}
            />
          )}

          {view === 'analytics' && <AnalyticsView analytics={analytics} />}

          {view === 'updates' && (
            <UpdatesView
              announcements={announcements}
              meta={meta}
              onRefresh={loadCoreData}
              onToast={addToast}
            />
          )}

          {view === 'calendar' && (
            <CalendarView
              meta={meta}
              onSelectIssue={setSelectedIssueId}
              onRequireAuth={() => setAuthOpen(true)}
              onToast={addToast}
            />
          )}

          {view === 'tasks' && (
            <TasksView
              onSelectIssue={setSelectedIssueId}
              onRequireAuth={() => setAuthOpen(true)}
              onToast={addToast}
            />
          )}

          {view === 'documents' && (
            <DocumentsView
              onRequireAuth={() => setAuthOpen(true)}
              onToast={addToast}
            />
          )}

          {view === 'profile' && (
            <ProfileView
              meta={meta}
              theme={theme}
              onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              onNavigate={handleNavigate}
              onOpenMyTickets={() => {
                setFilters((prev) => ({ ...prev, scope: 'mine', status: 'all' }));
                handleNavigate('issues');
              }}
              onRequireAuth={() => setAuthOpen(true)}
              onToast={addToast}
            />
          )}

          {view === 'admin' && isAdmin && (
            <AdminView onRefreshMeta={loadMeta} onToast={addToast} />
          )}
        </main>

        <footer className="app-footer">
          <span>© {new Date().getFullYear()} CivicDesk Municipal Service Portal</span>
          <span>Transparency · Accountability · Responsive Public Service</span>
        </footer>
      </div>

      {/* Responsive Mobile Bottom Navigation (All 6 Primary Pages) */}
      <nav className="mobile-bottom-nav" aria-label="Bottom navigation">
        {primaryNavItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              className={`mobile-bottom-btn ${view === item.key ? 'active' : ''}`}
              onClick={() => handleNavigate(item.key)}
            >
              <Icon size={17} />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Drawers */}
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onToast={addToast} />

      <ReportIssueModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        meta={meta}
        onCreated={handleRefreshAll}
        onToast={addToast}
      />

      <IssueDetailDrawer
        issueId={selectedIssueId}
        meta={meta}
        staffUsers={staffUsers}
        onClose={() => setSelectedIssueId(null)}
        onUpdated={handleRefreshAll}
        onDeleted={handleRefreshAll}
        onRequireAuth={() => {
          setSelectedIssueId(null);
          setAuthOpen(true);
        }}
        onToast={addToast}
      />

      <ToastContainer toasts={toasts} />
    </div>
  );
}
