const TOKEN_KEY = 'civicdesk_token';

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

async function request(path, options = {}) {
  const token = getToken();
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
    body: isFormData ? options.body : options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (response.headers.get('content-type')?.includes('text/csv')) {
    if (!response.ok) throw new Error('Failed to export CSV.');
    return response.blob();
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    if (response.status === 401 && token && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
      setToken(null);
      unauthorizedHandler?.(data?.error || 'Your session has expired. Please sign in again.');
    }
    const err = new Error(data?.error || `Request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }
  return data;
}

export const api = {
  health: () => request('/health'),
  meta: () => request('/meta'),

  // Auth
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials }),
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),
  updateMe: (payload) => request('/auth/me', { method: 'PATCH', body: payload }),

  // Issues
  listIssues: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'all') qs.set(k, String(v));
    });
    const q = qs.toString();
    return request(`/issues${q ? `?${q}` : ''}`);
  },
  getIssue: (id) => request(`/issues/${id}`),
  createIssue: (payload) => request('/issues', { method: 'POST', body: payload }),
  updateIssue: (id, payload) => request(`/issues/${id}`, { method: 'PATCH', body: payload }),
  deleteIssue: (id) => request(`/issues/${id}`, { method: 'DELETE' }),
  toggleUpvote: (id) => request(`/issues/${id}/upvote`, { method: 'POST' }),
  addComment: (id, payload) => request(`/issues/${id}/comments`, { method: 'POST', body: payload }),
  submitFeedback: (id, payload) => request(`/issues/${id}/feedback`, { method: 'POST', body: payload }),
  exportIssuesCsv: async (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'all') qs.set(k, String(v));
    });
    const blob = await request(`/issues/export/csv${qs.toString() ? `?${qs}` : ''}`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `civicdesk-issues-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  // Departments & Users
  listDepartments: () => request('/departments'),
  updateDepartment: (id, payload) => request(`/departments/${id}`, { method: 'PATCH', body: payload }),
  listUsers: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/users${qs ? `?${qs}` : ''}`);
  },
  updateUser: (id, payload) => request(`/users/${id}`, { method: 'PATCH', body: payload }),

  // Community & Analytics
  listAnnouncements: () => request('/announcements'),
  createAnnouncement: (payload) => request('/announcements', { method: 'POST', body: payload }),
  deleteAnnouncement: (id) => request(`/announcements/${id}`, { method: 'DELETE' }),
  listNotifications: () => request('/notifications'),
  markAllNotificationsRead: () => request('/notifications/read-all', { method: 'PATCH' }),
  markNotificationRead: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
  analytics: () => request('/analytics'),

  // Calendar, Tasks, Documents & Profile Summary
  getCalendar: () => request('/calendar'),
  createCalendarEvent: (payload) => request('/calendar', { method: 'POST', body: payload }),
  deleteCalendarEvent: (id) => request(`/calendar/${id}`, { method: 'DELETE' }),

  listTasks: (status = 'all') => request(`/tasks${status && status !== 'all' ? `?status=${status}` : ''}`),
  createTask: (payload) => request('/tasks', { method: 'POST', body: payload }),
  updateTask: (id, payload) => request(`/tasks/${id}`, { method: 'PATCH', body: payload }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),

  listDocuments: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v && v !== 'all') qs.set(k, String(v));
    });
    return request(`/documents${qs.toString() ? `?${qs}` : ''}`);
  },
  createDocument: (payload) => request('/documents', { method: 'POST', body: payload }),
  deleteDocument: (id) => request(`/documents/${id}`, { method: 'DELETE' }),

  profileSummary: () => request('/profile/summary'),
  dashboard: () => request('/dashboard'),

  // Government Services Catalog
  listGovServices: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'all') qs.set(k, String(v));
    });
    return request(`/services${qs.toString() ? `?${qs}` : ''}`);
  },
  getGovService: (idOrSlug) => request(`/services/${idOrSlug}`),
  createGovService: (payload) => request('/services', { method: 'POST', body: payload }),
  updateGovService: (id, payload) => request(`/services/${id}`, { method: 'PATCH', body: payload }),
  applyGovService: (id, payload) => request(`/services/${id}/apply`, { method: 'POST', body: payload }),
};
