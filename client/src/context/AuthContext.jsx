import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from '../api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [sessionExpiredMsg, setSessionExpiredMsg] = useState('');

  const clearClientSession = useCallback(() => {
    setToken(null);
    setUser(null);
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!getToken()) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const data = await api.listNotifications();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // handled by unauthorizedHandler if 401
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      clearClientSession();
      setSessionExpiredMsg(msg);
    });
    return () => setUnauthorizedHandler(null);
  }, [clearClientSession]);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      const token = getToken();
      if (!token) {
        if (active) setLoading(false);
        return;
      }
      try {
        const data = await api.me();
        if (active) {
          setUser(data.user);
          await refreshNotifications();
        }
      } catch {
        clearClientSession();
      } finally {
        if (active) setLoading(false);
      }
    }
    hydrate();
    return () => {
      active = false;
    };
  }, [refreshNotifications, clearClientSession]);

  const login = useCallback(async (credentials) => {
    setSessionExpiredMsg('');
    const data = await api.login(credentials);
    setToken(data.token);
    setUser(data.user);
    await refreshNotifications();
    return data.user;
  }, [refreshNotifications]);

  const register = useCallback(async (payload) => {
    setSessionExpiredMsg('');
    const data = await api.register(payload);
    setToken(data.token);
    setUser(data.user);
    setNotifications([]);
    setUnreadCount(0);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getToken()) {
        await api.logout();
      }
    } catch {
      // Always clear local session even if server revocation fails
    } finally {
      setSessionExpiredMsg('');
      clearClientSession();
    }
  }, [clearClientSession]);

  const updateProfile = useCallback(async (payload) => {
    const data = await api.updateMe(payload);
    setUser(data.user);
    return data.user;
  }, []);

  const markAllRead = useCallback(async () => {
    await api.markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    setUnreadCount(0);
  }, []);

  const markRead = useCallback(async (id) => {
    await api.markNotificationRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  }, []);

  const isStaff = Boolean(user && ['staff', 'admin'].includes(user.role));
  const isAdmin = Boolean(user && user.role === 'admin');

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isStaff,
        isAdmin,
        notifications,
        unreadCount,
        sessionExpiredMsg,
        clearSessionExpiredMsg: () => setSessionExpiredMsg(''),
        login,
        register,
        logout,
        updateProfile,
        refreshNotifications,
        markAllRead,
        markRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
