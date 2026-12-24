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
  UserPlus,
  Menu,
  X,
  CheckCheck,
  Lock,
} from 'lucide-react';
import { api } from './api.js';
import { useAuth } from './context/AuthContext.jsx';
import { Avatar, ToastContainer } from './components/Badges.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import ReportIssueModal from './components/ReportIssueModal.jsx';
import IssueDetailDrawer from './components/IssueDetailDrawer.jsx';
import OverviewView from './views/OverviewView.jsx';
import IssuesView from './views/IssuesView.jsx';
import ServicesCatalogView from './views/ServicesCatalogView.jsx';
import ServiceDetailView from './views/ServiceDetailView.jsx';
import MapView from './views/MapView.jsx';
import AnalyticsView from './views/AnalyticsView.jsx';
import UpdatesView from './views/UpdatesView.jsx';
import AdminView from './views/AdminView.jsx';
import CalendarView from './views/CalendarView.jsx';
import TasksView from './views/TasksView.jsx';
import DocumentsView from './views/DocumentsView.jsx';
import ProfileView from './views/ProfileView.jsx';
import LoginPage from './views/LoginPage.jsx';
import RegisterPage from './views/RegisterPage.jsx';
import { timeAgo } from './utils/format.js';

const VIEW_TO_HASH = {
  overview: '#/dashboard',
  services: '#/services',
  serviceDetail: '#/service',
  issues: '#/tickets',
  calendar: '#/calendar',
  tasks: '#/tasks',
  documents: '#/documents',
  profile: '#/profile',
  map: '#/map',
  analytics: '#/analytics',
  updates: '#/updates',
  admin: '#/admin',
  login: '#/login',
  register: '#/register',
};

const HASH_TO_VIEW = Object.fromEntries(
  Object.entries(VIEW_TO_HASH).map(([k, v]) => [v, k])
);

function parseHashRoute() {
  const h = window.location.hash.split('?')[0];
  if (h.startsWith('#/service/')) {
    return { view: 'serviceDetail', slug: decodeURIComponent(h.slice('#/service/'.length)) };
  }
  return { view: HASH_TO_VIEW[h] || 'overview', slug: null };
}

function getInitialView() {
  return parseHashRoute().view;
}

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
    sessionExpiredMsg,
    clearSessionExpiredMsg,
  } = useAuth();

  const [view, setView] = useState(getInitialView);
  const [selectedServiceSlug, setSelectedServiceSlug] = useState(() => parseHashRoute().slug);
  const [returnView, setReturnView] = useState('overview');
  const [authNotice, setAuthNotice] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('civicdesk_theme') || 'light');
  const [meta, setMeta] = useState({ departments: [], categories: [], wards: [] });
  const [issues, setIssues] = useState([]);
  const [issuesLoading, setIssuesLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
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
  const [notifOpen, setNotifOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const navigate = useCallback((nextView, param = null) => {
    setView(nextView);
    setSidebarOpen(false);
    setNotifOpen(false);
    let targetHash = VIEW_TO_HASH[nextView] || '#/dashboard';
    if (nextView === 'serviceDetail' && param) {
      setSelectedServiceSlug(param);
      targetHash = `#/service/${encodeURIComponent(param)}`;
    }
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const goToLogin = useCallback((intended = null, notice = '') => {
    if (intended && !['login', 'register'].includes(intended)) {
      setReturnView(intended);
    }
    setAuthNotice(notice);
    navigate('login');
  }, [navigate]);

  // Listen for browser back/forward hash changes
  useEffect(() => {
    const onHash = () => {
      const parsed = parseHashRoute();
      setView(parsed.view);
      if (parsed.slug) setSelectedServiceSlug(parsed.slug);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Redirect automatically to Login if server returns 401 (expired/revoked session)
  useEffect(() => {
    if (sessionExpiredMsg) {
      addToast(sessionExpiredMsg, 'error');
      goToLogin(view, sessionExpiredMsg);
      clearSessionExpiredMsg();
    }
  }, [sessionExpiredMsg, addToast, goToLogin, clearSessionExpiredMsg, view]);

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
    setDashboardLoading(true);
    try {
      const [aData, annData, dData] = await Promise.all([
        api.analytics(),
        api.listAnnouncements(),
        api.dashboard(),
      ]);
      setAnalytics(aData);
      setAnnouncements(annData.announcements || []);
      setDashboard(dData);
    } catch {
      // ignore transient errors
    } finally {
      setDashboardLoading(false);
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
  }, [loadMeta]);

  useEffect(() => {
    loadCoreData();
  }, [loadCoreData, user]);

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

  const handleLogout = useCallback(async () => {
    await logout();
    setSelectedIssueId(null);
    setReportOpen(false);
    setFilters((prev) => ({ ...prev, scope: 'all' }));
    addToast('You have been securely signed out.', 'info');
    goToLogin('overview', 'You have signed out safely. Sign in again to access private pages.');
  }, [logout, addToast, goToLogin]);

  const handleOpenReport = () => {
    if (!user) {
      goToLogin('issues', 'Please sign in to submit a civic service request.');
      return;
    }
    setReportOpen(true);
  };

  const handleUpvote = async (issueId) => {
    if (!user) {
      goToLogin('issues', 'Sign in to support and prioritize civic issues.');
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

  const handleFilterByCategory = (categoryKey) => {
    setFilters((prev) => ({ ...prev, category: categoryKey, status: 'all' }));
    navigate('issues');
  };

  const handleFilterByDepartment = (departmentId) => {
    setFilters((prev) => ({ ...prev, department_id: departmentId, status: 'all' }));
    navigate('issues');
  };

  const handleToggleDashboardTask = async (task) => {
    if (!user) {
      goToLogin('overview', 'Sign in to update your tasks.');
      return;
    }
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      await api.updateTask(task.id, { status: nextStatus });
      await loadCoreData();
      addToast(nextStatus === 'completed' ? 'Task marked completed.' : 'Task reopened.', 'success');
    } catch (err) {
      addToast(err.message || 'Could not update task.', 'error');
    }
  };

  const handleAuthSuccess = () => {
    setAuthNotice('');
    navigate(returnView && !['login', 'register'].includes(returnView) ? returnView : 'overview');
  };

  // Dedicated full-page Login & Registration views
  if (view === 'login') {
    return (
      <>
        <LoginPage
          redirectNotice={authNotice}
          onSuccess={handleAuthSuccess}
          onGoRegister={() => {
            setAuthNotice('');
            navigate('register');
          }}
          onBackHome={() => {
            setAuthNotice('');
            navigate('overview');
          }}
          onToast={addToast}
        />
        <ToastContainer toasts={toasts} />
      </>
    );
  }

  if (view === 'register') {
    return (
      <>
        <RegisterPage
          onSuccess={handleAuthSuccess}
          onGoLogin={() => navigate('login')}
          onBackHome={() => navigate('overview')}
          onToast={addToast}
        />
        <ToastContainer toasts={toasts} />
      </>
    );
  }

  const activeCount = analytics?.summary?.active ?? 0;

  // Primary 6 connected navigation items (Sidebar + Bottom Nav)
  const primaryNavItems = [
    { key: 'overview', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard, isPrivate: false },
    { key: 'services', label: 'Services', shortLabel: 'Services', icon: Briefcase, isPrivate: false },
    { key: 'calendar', label: 'Calendar', shortLabel: 'Calendar', icon: Calendar, isPrivate: false },
    { key: 'tasks', label: 'My Tasks', shortLabel: 'Tasks', icon: CheckSquare, isPrivate: true },
    { key: 'documents', label: 'Documents', shortLabel: 'Docs', icon: FolderOpen, isPrivate: false },
    { key: 'profile', label: 'Profile', shortLabel: 'Profile', icon: User, isPrivate: true },
  ];

  // Secondary civic portal tools (Sidebar)
  const civicTools = [
    { key: 'issues', label: 'Service Tickets', icon: Search, badge: activeCount > 0 ? activeCount : null },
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
            const showLock = item.isPrivate && !user;
            return (
              <button
                key={item.key}
                className={`nav-item ${view === item.key || (item.key === 'services' && view === 'serviceDetail') ? 'active' : ''}`}
                onClick={() => navigate(item.key)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {showLock ? (
                  <Lock size={13} style={{ marginLeft: 'auto', opacity: 0.7 }} />
                ) : item.badge !== null && item.badge !== undefined ? (
                  <span className="nav-badge">{item.badge}</span>
                ) : null}
              </button>
            );
          })}

          <div className="nav-section-label">Civic Tools</div>
          {civicTools.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                className={`nav-item ${view === item.key || (item.key === 'services' && view === 'serviceDetail') ? 'active' : ''}`}
                onClick={() => navigate(item.key)}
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
                onClick={() => navigate('admin')}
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
              <button
                type="button"
                onClick={() => navigate('profile')}
                style={{ display: 'flex', alignItems: 'center', gap: 10, border: 'none', background: 'transparent', padding: 0, flex: 1, minWidth: 0, textAlign: 'left' }}
              >
                <Avatar name={user.name} color={user.avatar_color} size={34} />
                <div className="sidebar-user-info">
                  <div className="sidebar-user-name">{user.name}</div>
                  <div className="sidebar-user-role">{user.role === 'staff' ? 'Staff Officer' : user.role}</div>
                </div>
              </button>
              <button
                className="icon-btn"
                style={{ width: 30, height: 30, background: 'rgba(255,255,255,0.12)', border: 'none', color: '#fff' }}
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}>
              <button
                className="nav-item"
                style={{ justifyContent: 'center', background: 'rgba(255,255,255,0.14)', color: '#fff', padding: '9px 6px', fontSize: 12.5 }}
                onClick={() => goToLogin(view)}
              >
                <LogIn size={14} />
                <span>Login</span>
              </button>
              <button
                className="nav-item"
                style={{ justifyContent: 'center', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.2)', color: '#fff', padding: '9px 6px', fontSize: 12.5 }}
                onClick={() => navigate('register')}
              >
                <UserPlus size={14} />
                <span>Register</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-area">
        <div className="gov-banner">
          <div className="gov-banner-left">
            <ShieldCheck size={13} />
            <span>An official municipal digital service desk · Protected JWT &amp; SQLite portal</span>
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
                    navigate('issues');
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

            {user ? (
              <>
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

                <button className="btn btn-secondary btn-sm" onClick={handleLogout} title="Sign out">
                  <LogOut size={14} /> Logout
                </button>
              </>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button className="btn btn-secondary btn-sm" onClick={() => navigate('register')}>
                  Register
                </button>
                <button className="btn btn-primary btn-sm" onClick={() => goToLogin(view)}>
                  <LogIn size={14} /> Sign In
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="page-content">
          {view === 'overview' && (
            <OverviewView
              dashboard={dashboard}
              dashboardLoading={dashboardLoading}
              analytics={analytics}
              announcements={announcements}
              onRefreshDashboard={handleRefreshAll}
              onToggleTask={handleToggleDashboardTask}
              onOpenReport={handleOpenReport}
              onNavigate={navigate}
              onSelectIssue={setSelectedIssueId}
              onGoLogin={() => goToLogin('overview', 'Sign in to manage your tasks and private civic records.')}
              onFilterByDepartment={handleFilterByDepartment}
            />
          )}

          {view === 'services' && (
            <ServicesCatalogView
              meta={meta}
              onSelectService={(slug) => navigate('serviceDetail', slug)}
              onOpenRequestsDesk={() => navigate('issues')}
              onOpenReport={handleOpenReport}
              onToast={addToast}
            />
          )}

          {view === 'serviceDetail' && selectedServiceSlug && (
            <ServiceDetailView
              serviceIdOrSlug={selectedServiceSlug}
              meta={meta}
              onBack={() => navigate('services')}
              onSelectService={(slug) => navigate('serviceDetail', slug)}
              onOpenTicket={(ticketId) => {
                handleRefreshAll();
                setSelectedIssueId(ticketId);
              }}
              onRequireAuth={() =>
                goToLogin('serviceDetail', 'Please sign in to apply for this government service.')
              }
              onToast={addToast}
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
              onRequireAuth={() => goToLogin('calendar', 'Please sign in to add events to the calendar.')}
              onToast={addToast}
            />
          )}

          {/* PROTECTED PRIVATE USER PAGES */}
          {view === 'tasks' && (
            <ProtectedRoute
              pageTitle="My Tasks"
              onGoLogin={() => goToLogin('tasks', 'Sign in to view and manage your private tasks.')}
              onGoRegister={() => {
                setReturnView('tasks');
                navigate('register');
              }}
              onGoHome={() => navigate('overview')}
            >
              <TasksView
                onSelectIssue={setSelectedIssueId}
                onRequireAuth={() => goToLogin('tasks', 'Sign in to manage your tasks.')}
                onToast={addToast}
              />
            </ProtectedRoute>
          )}

          {view === 'documents' && (
            <DocumentsView
              onRequireAuth={() => goToLogin('documents', 'Sign in to upload documents to your CivicDesk vault.')}
              onToast={addToast}
            />
          )}

          {view === 'profile' && (
            <ProtectedRoute
              pageTitle="My Profile"
              onGoLogin={() => goToLogin('profile', 'Sign in to access your private profile and account settings.')}
              onGoRegister={() => {
                setReturnView('profile');
                navigate('register');
              }}
              onGoHome={() => navigate('overview')}
            >
              <ProfileView
                meta={meta}
                theme={theme}
                onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                onNavigate={navigate}
                onOpenMyTickets={() => {
                  setFilters((prev) => ({ ...prev, scope: 'mine', status: 'all' }));
                  navigate('issues');
                }}
                onRequireAuth={() => goToLogin('profile')}
                onToast={addToast}
              />
            </ProtectedRoute>
          )}

          {view === 'admin' && (
            <ProtectedRoute
              requiredRole="admin"
              pageTitle="Admin Console"
              onGoLogin={() => goToLogin('admin', 'Administrator sign-in is required to access the Admin Console.')}
              onGoRegister={() => navigate('register')}
              onGoHome={() => navigate('overview')}
            >
              <AdminView onRefreshMeta={loadMeta} onToast={addToast} />
            </ProtectedRoute>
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
              className={`mobile-bottom-btn ${view === item.key || (item.key === 'services' && view === 'serviceDetail') ? 'active' : ''}`}
              onClick={() => navigate(item.key)}
            >
              <Icon size={17} />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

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
          goToLogin(view, 'Please sign in to interact with this ticket.');
        }}
        onToast={addToast}
      />

      <ToastContainer toasts={toasts} />
    </div>
  );
}
