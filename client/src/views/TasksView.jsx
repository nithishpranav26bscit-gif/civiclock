import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckSquare,
  Square,
  Plus,
  Trash2,
  Clock,
  CheckCircle2,
  AlertCircle,
  Link2,
  LogIn,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PriorityBadge } from '../components/Badges.jsx';

export default function TasksView({ onSelectIssue, onRequireAuth, onToast }) {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickPriority, setQuickPriority] = useState('medium');
  const [quickDue, setQuickDue] = useState('');
  const [quickCategory, setQuickCategory] = useState('General');
  const [submitting, setSubmitting] = useState(false);

  const loadTasks = useCallback(async () => {
    if (!user) {
      setTasks([]);
      return;
    }
    setLoading(true);
    try {
      const data = await api.listTasks('all');
      setTasks(data.tasks || []);
    } catch (err) {
      onToast?.(err.message || 'Could not load tasks.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, onToast]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    setSubmitting(true);
    try {
      await api.createTask({
        title: quickTitle.trim(),
        priority: quickPriority,
        due_date: quickDue || null,
        category: quickCategory,
      });
      setQuickTitle('');
      setQuickDue('');
      await loadTasks();
      onToast?.('Task added to My Tasks.', 'success');
    } catch (err) {
      onToast?.(err.message || 'Could not add task.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleDone = async (task) => {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      await api.updateTask(task.id, { status: nextStatus });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)));
    } catch (err) {
      onToast?.(err.message || 'Could not update task.', 'error');
    }
  };

  const handleStatusChange = async (task, nextStatus) => {
    try {
      await api.updateTask(task.id, { status: nextStatus });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)));
    } catch (err) {
      onToast?.(err.message || 'Could not update status.', 'error');
    }
  };

  const handleDelete = async (taskId) => {
    try {
      await api.deleteTask(taskId);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      onToast?.('Task deleted.', 'info');
    } catch (err) {
      onToast?.(err.message || 'Could not delete task.', 'error');
    }
  };

  if (!user) {
    return (
      <div>
        <div className="page-header">
          <div>
            <h1 className="page-title">My Tasks</h1>
            <p className="page-subtitle">Personal action items, municipal follow-ups, and ticket checklists.</p>
          </div>
        </div>
        <div className="card">
          <div className="empty-state" style={{ padding: '60px 24px' }}>
            <div className="service-icon-box" style={{ width: 54, height: 54 }}>
              <CheckSquare size={26} />
            </div>
            <h3 style={{ fontSize: 18 }}>Sign in to access My Tasks</h3>
            <p style={{ maxWidth: 420, color: 'var(--text-secondary)' }}>
              Keep track of follow-ups on your reported issues, permit deadlines, and personal civic checklists synced to SQLite.
            </p>
            <button className="btn btn-primary" onClick={onRequireAuth}>
              <LogIn size={16} /> Sign In / Demo Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const pendingCount = tasks.filter((t) => t.status === 'pending').length;
  const inProgressCount = tasks.filter((t) => t.status === 'in_progress').length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const completionPct = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0;

  const filtered = tasks.filter((t) => (statusFilter === 'all' ? true : t.status === statusFilter));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Tasks</h1>
          <p className="page-subtitle">
            Manage personal follow-ups, inspection checklists, and municipal action items.
          </p>
        </div>
      </div>

      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Tasks</span>
            <div className="kpi-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
              <CheckSquare size={18} />
            </div>
          </div>
          <div className="kpi-value">{tasks.length}</div>
          <div className="kpi-meta">{completionPct}% completion rate</div>
        </div>
        <div className="kpi-card" style={{ borderTopColor: '#D97706' }}>
          <div className="kpi-top">
            <span className="kpi-label">Pending</span>
            <div className="kpi-icon" style={{ background: 'var(--status-triaged-bg)', color: 'var(--status-triaged-fg)' }}>
              <Clock size={18} />
            </div>
          </div>
          <div className="kpi-value">{pendingCount}</div>
          <div className="kpi-meta">Ready to start</div>
        </div>
        <div className="kpi-card" style={{ borderTopColor: '#1D4ED8' }}>
          <div className="kpi-top">
            <span className="kpi-label">In Progress</span>
            <div className="kpi-icon" style={{ background: 'var(--status-progress-bg)', color: 'var(--status-progress-fg)' }}>
              <AlertCircle size={18} />
            </div>
          </div>
          <div className="kpi-value">{inProgressCount}</div>
          <div className="kpi-meta">Actively underway</div>
        </div>
        <div className="kpi-card" style={{ borderTopColor: '#059669' }}>
          <div className="kpi-top">
            <span className="kpi-label">Completed</span>
            <div className="kpi-icon" style={{ background: 'var(--status-resolved-bg)', color: 'var(--status-resolved-fg)' }}>
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className="kpi-value">{completedCount}</div>
          <div className="kpi-meta">Finished items</div>
        </div>
      </section>

      {/* Quick Add Task Bar */}
      <form className="card" style={{ marginBottom: 18 }} onSubmit={handleAddTask}>
        <div className="card-body" style={{ padding: 16 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <input
              className="text-input"
              style={{ flex: 1, minWidth: 220 }}
              required
              placeholder="Add a new civic task or follow-up reminder..."
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
            />
            <select className="select-input" value={quickCategory} onChange={(e) => setQuickCategory(e.target.value)}>
              <option value="General">General</option>
              <option value="Roads">Roads</option>
              <option value="Utilities">Utilities</option>
              <option value="Traffic">Traffic</option>
              <option value="Follow-up">Follow-up</option>
              <option value="Compliance">Compliance</option>
              <option value="Civic">Civic</option>
            </select>
            <select className="select-input" value={quickPriority} onChange={(e) => setQuickPriority(e.target.value)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
            <input
              type="date"
              className="text-input"
              aria-label="Due date"
              value={quickDue}
              onChange={(e) => setQuickDue(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Plus size={16} /> Add Task
            </button>
          </div>
        </div>
      </form>

      {/* Filter Bar */}
      <div className="filter-bar">
        <div className="segmented">
          <button className={statusFilter === 'all' ? 'active' : ''} onClick={() => setStatusFilter('all')}>
            All ({tasks.length})
          </button>
          <button className={statusFilter === 'pending' ? 'active' : ''} onClick={() => setStatusFilter('pending')}>
            Pending ({pendingCount})
          </button>
          <button className={statusFilter === 'in_progress' ? 'active' : ''} onClick={() => setStatusFilter('in_progress')}>
            In Progress ({inProgressCount})
          </button>
          <button className={statusFilter === 'completed' ? 'active' : ''} onClick={() => setStatusFilter('completed')}>
            Completed ({completedCount})
          </button>
        </div>
      </div>

      {/* Task List */}
      <div className="card">
        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {loading ? (
            <div className="empty-state">
              <div className="spinner" />
              <span>Loading your tasks...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <CheckCircle2 size={28} color="var(--text-muted)" />
              <span>No tasks in this view. Add one above to stay organized.</span>
            </div>
          ) : (
            filtered.map((task) => {
              const done = task.status === 'completed';
              return (
                <div key={task.id} className={`task-row ${done ? 'done' : ''}`}>
                  <button
                    className="task-check-btn"
                    onClick={() => handleToggleDone(task)}
                    aria-label={done ? 'Mark task pending' : 'Mark task complete'}
                  >
                    {done ? <CheckSquare size={20} color="#059669" /> : <Square size={20} color="var(--accent)" />}
                  </button>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="task-title" style={{ textDecoration: done ? 'line-through' : 'none', opacity: done ? 0.65 : 1 }}>
                      {task.title}
                    </div>
                    {task.notes && (
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>{task.notes}</div>
                    )}
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 6 }}>
                      <span className="badge" style={{ background: 'var(--accent-soft)', color: 'var(--accent-strong)' }}>
                        {task.category}
                      </span>
                      <PriorityBadge priority={task.priority} />
                      {task.due_date && (
                        <span className="sla-pill ok">
                          <Clock size={11} /> Due {task.due_date}
                        </span>
                      )}
                      {task.related_ticket_no && (
                        <button
                          type="button"
                          className="ticket-code"
                          style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                          onClick={() => task.issue_id && onSelectIssue?.(task.issue_id)}
                        >
                          <Link2 size={11} /> {task.related_ticket_no}
                        </button>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <select
                      className="select-input"
                      style={{ height: 32, fontSize: 12 }}
                      value={task.status}
                      onChange={(e) => handleStatusChange(task, e.target.value)}
                      aria-label="Task status"
                    >
                      <option value="pending">Pending</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                    <button
                      className="icon-btn"
                      style={{ width: 32, height: 32, color: 'var(--danger)' }}
                      onClick={() => handleDelete(task.id)}
                      aria-label="Delete task"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
