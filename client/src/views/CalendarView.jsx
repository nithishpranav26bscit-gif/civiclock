import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  MapPin,
  Clock,
  Trash2,
  X,
  Calendar as CalendarIcon,
  List,
  Grid3X3,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const EVENT_TYPE_META = {
  meeting: { label: 'Public Meeting', color: '#145DA0', bg: 'var(--accent-soft)', fg: 'var(--accent-strong)' },
  hearing: { label: 'Council Hearing', color: '#1D4ED8', bg: 'var(--status-progress-bg)', fg: 'var(--status-progress-fg)' },
  maintenance: { label: 'Maintenance', color: '#D97706', bg: 'var(--status-triaged-bg)', fg: 'var(--status-triaged-fg)' },
  inspection: { label: 'Field Inspection', color: '#059669', bg: 'var(--status-resolved-bg)', fg: 'var(--status-resolved-fg)' },
  deadline: { label: 'SLA / Deadline', color: '#DC2626', bg: 'var(--status-open-bg)', fg: 'var(--status-open-fg)' },
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toDateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function CalendarView({ meta, onSelectIssue, onRequireAuth, onToast }) {
  const { user, isAdmin, isStaff } = useAuth();
  const [events, setEvents] = useState([]);
  const [ticketDeadlines, setTicketDeadlines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('month');
  const [showSla, setShowSla] = useState(true);
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState(() => toDateKey(new Date()));
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    event_type: 'meeting',
    event_date: toDateKey(new Date()),
    start_time: '09:30',
    end_time: '10:30',
    location: '',
    ward: 'All Wards',
    is_public: true,
  });
  const [saving, setSaving] = useState(false);

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getCalendar();
      setEvents(data.events || []);
      setTicketDeadlines(data.ticketDeadlines || []);
    } catch (err) {
      onToast?.(err.message || 'Could not load calendar.', 'error');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar, user]);

  const combinedEvents = useMemo(() => {
    return showSla ? [...events, ...ticketDeadlines] : events;
  }, [events, ticketDeadlines, showSla]);

  const eventsByDate = useMemo(() => {
    const map = {};
    for (const ev of combinedEvents) {
      const key = ev.event_date;
      if (!map[key]) map[key] = [];
      map[key].push(ev);
    }
    return map;
  }, [combinedEvents]);

  const calendarCells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstDay; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month, d);
      cells.push({ day: d, key: toDateKey(dt) });
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [cursor]);

  const selectedDayEvents = eventsByDate[selectedDay] || [];
  const todayKey = toDateKey(new Date());
  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const upcomingAgenda = useMemo(() => {
    return [...combinedEvents]
      .filter((e) => e.event_date >= todayKey)
      .sort((a, b) => `${a.event_date} ${a.start_time}`.localeCompare(`${b.event_date} ${b.start_time}`))
      .slice(0, 20);
  }, [combinedEvents, todayKey]);

  const handleOpenAdd = () => {
    if (!user) return onRequireAuth?.();
    setForm((prev) => ({ ...prev, event_date: selectedDay }));
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.createCalendarEvent(form);
      setModalOpen(false);
      setForm({
        title: '',
        description: '',
        event_type: 'meeting',
        event_date: selectedDay,
        start_time: '09:30',
        end_time: '10:30',
        location: '',
        ward: 'All Wards',
        is_public: true,
      });
      await loadCalendar();
      onToast?.('Calendar event added.', 'success');
    } catch (err) {
      onToast?.(err.message || 'Could not add event.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ev) => {
    if (!window.confirm(`Remove "${ev.title}" from the calendar?`)) return;
    try {
      await api.deleteCalendarEvent(ev.id);
      await loadCalendar();
      onToast?.('Event removed.', 'info');
    } catch (err) {
      onToast?.(err.message || 'Could not remove event.', 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Civic Calendar</h1>
          <p className="page-subtitle">
            Public hearings, maintenance windows, field inspections, personal reminders, and active SLA due dates.
          </p>
        </div>
        <div className="page-actions">
          <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', gap: 7 }}>
            <input type="checkbox" checked={showSla} onChange={(e) => setShowSla(e.target.checked)} />
            Show Ticket SLAs
          </label>
          <div className="segmented">
            <button className={viewMode === 'month' ? 'active' : ''} onClick={() => setViewMode('month')}>
              <Grid3X3 size={14} /> Month
            </button>
            <button className={viewMode === 'agenda' ? 'active' : ''} onClick={() => setViewMode('agenda')}>
              <List size={14} /> Agenda
            </button>
          </div>
          <button className="btn btn-primary" onClick={handleOpenAdd}>
            <Plus size={16} /> Add Event
          </button>
        </div>
      </div>

      {/* Event Type Legend */}
      <div className="filter-bar" style={{ gap: 12 }}>
        {Object.entries(EVENT_TYPE_META).map(([k, v]) => (
          <span key={k} className="badge" style={{ background: v.bg, color: v.fg }}>
            <span className="badge-dot" />
            {v.label}
          </span>
        ))}
      </div>

      {loading ? (
        <div className="card">
          <div className="empty-state">
            <div className="spinner" />
            <span>Loading civic schedule...</span>
          </div>
        </div>
      ) : viewMode === 'month' ? (
        <div className="calendar-layout">
          <div className="card">
            <div className="card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  className="icon-btn"
                  style={{ width: 32, height: 32 }}
                  onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
                  aria-label="Previous month"
                >
                  <ChevronLeft size={16} />
                </button>
                <h3 className="card-title" style={{ minWidth: 145, textAlign: 'center' }}>{monthLabel}</h3>
                <button
                  className="icon-btn"
                  style={{ width: 32, height: 32 }}
                  onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
                  aria-label="Next month"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const now = new Date();
                  setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedDay(toDateKey(now));
                }}
              >
                Today
              </button>
            </div>
            <div className="card-body" style={{ padding: 12 }}>
              <div className="cal-grid cal-weekdays">
                {WEEKDAYS.map((w) => (
                  <div key={w} className="cal-weekday">{w}</div>
                ))}
              </div>
              <div className="cal-grid">
                {calendarCells.map((cell, idx) => {
                  if (!cell) return <div key={`empty-${idx}`} className="cal-cell empty" />;
                  const dayEvents = eventsByDate[cell.key] || [];
                  const isToday = cell.key === todayKey;
                  const isSelected = cell.key === selectedDay;
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      className={`cal-cell ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}`}
                      onClick={() => setSelectedDay(cell.key)}
                    >
                      <span className="cal-day-num">{cell.day}</span>
                      <div className="cal-dots">
                        {dayEvents.slice(0, 3).map((ev) => {
                          const metaEv = EVENT_TYPE_META[ev.event_type] || EVENT_TYPE_META.meeting;
                          return (
                            <span
                              key={ev.id}
                              className="cal-pill"
                              style={{ background: metaEv.bg, color: metaEv.fg }}
                              title={ev.title}
                            >
                              {ev.title}
                            </span>
                          );
                        })}
                        {dayEvents.length > 3 && (
                          <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>
                            +{dayEvents.length - 3} more
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Selected Day Panel */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  {new Date(`${selectedDay}T12:00:00`).toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </h3>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  {selectedDayEvents.length} scheduled item{selectedDayEvents.length === 1 ? '' : 's'}
                </div>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={handleOpenAdd}>
                <Plus size={14} /> Add
              </button>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {selectedDayEvents.length === 0 ? (
                <div className="empty-state" style={{ padding: '28px 12px' }}>
                  <CalendarIcon size={26} color="var(--text-muted)" />
                  <span style={{ fontSize: 13 }}>No events on this date.</span>
                </div>
              ) : (
                selectedDayEvents.map((ev) => {
                  const typeMeta = EVENT_TYPE_META[ev.event_type] || EVENT_TYPE_META.meeting;
                  const canDelete = !ev.is_sla && user && (ev.user_id === user.id || isAdmin);
                  return (
                    <div
                      key={ev.id}
                      className="event-card"
                      style={{
                        borderLeft: `4px solid ${typeMeta.color}`,
                        cursor: ev.is_sla ? 'pointer' : 'default',
                      }}
                      onClick={() => {
                        if (ev.is_sla && ev.issue_id) onSelectIssue?.(ev.issue_id);
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                        <span className="badge" style={{ background: typeMeta.bg, color: typeMeta.fg }}>
                          {typeMeta.label}
                        </span>
                        {canDelete && (
                          <button
                            className="btn btn-ghost btn-sm"
                            style={{ padding: 4, color: 'var(--danger)' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(ev);
                            }}
                            aria-label="Delete event"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text)' }}>{ev.title}</div>
                      {ev.description && (
                        <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>{ev.description}</p>
                      )}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 8, fontSize: 11.5, color: 'var(--text-muted)' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Clock size={12} /> {ev.start_time}{ev.end_time ? ` – ${ev.end_time}` : ''}
                        </span>
                        {ev.location && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <MapPin size={12} /> {ev.location}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Upcoming Schedule ({upcomingAgenda.length})</h3>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date & Time</th>
                  <th>Event</th>
                  <th>Type</th>
                  <th>Location / Ward</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {upcomingAgenda.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>
                      No upcoming events.
                    </td>
                  </tr>
                ) : (
                  upcomingAgenda.map((ev) => {
                    const typeMeta = EVENT_TYPE_META[ev.event_type] || EVENT_TYPE_META.meeting;
                    const canDelete = !ev.is_sla && user && (ev.user_id === user.id || isAdmin);
                    return (
                      <tr key={ev.id} className={ev.is_sla ? 'clickable' : ''} onClick={() => ev.is_sla && onSelectIssue?.(ev.issue_id)}>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <strong>{ev.event_date}</strong>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{ev.start_time}{ev.end_time ? ` – ${ev.end_time}` : ''}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{ev.title}</div>
                          {ev.description && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{ev.description}</div>}
                        </td>
                        <td>
                          <span className="badge" style={{ background: typeMeta.bg, color: typeMeta.fg }}>
                            {typeMeta.label}
                          </span>
                        </td>
                        <td style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{ev.location || ev.ward}</td>
                        <td onClick={(e) => e.stopPropagation()}>
                          {ev.is_sla ? (
                            <button className="btn btn-secondary btn-sm" onClick={() => onSelectIssue?.(ev.issue_id)}>
                              Open Ticket
                            </button>
                          ) : canDelete ? (
                            <button className="btn btn-danger btn-sm" onClick={() => handleDelete(ev)}>
                              <Trash2 size={13} />
                            </button>
                          ) : (
                            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Public</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontSize: 17 }}>Add Calendar Event</h3>
              <button className="icon-btn" onClick={() => setModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="field">
                  <label>Title</label>
                  <input
                    className="text-input"
                    required
                    minLength={3}
                    placeholder="e.g., Ward 2 Town Hall Meeting"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label>Date</label>
                    <input
                      type="date"
                      className="text-input"
                      required
                      value={form.event_date}
                      onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Event Type</label>
                    <select className="select-input" value={form.event_type} onChange={(e) => setForm({ ...form, event_type: e.target.value })}>
                      <option value="meeting">Public Meeting</option>
                      <option value="hearing">Council Hearing</option>
                      <option value="maintenance">Maintenance Window</option>
                      <option value="inspection">Field Inspection</option>
                      <option value="deadline">Deadline / Reminder</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Start Time</label>
                    <input type="time" className="text-input" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>End Time</label>
                    <input type="time" className="text-input" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>Location</label>
                    <input className="text-input" placeholder="City Hall / Online" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>Ward</label>
                    <select className="select-input" value={form.ward} onChange={(e) => setForm({ ...form, ward: e.target.value })}>
                      <option value="All Wards">All Wards</option>
                      {(meta?.wards || []).map((w) => (
                        <option key={w.id} value={w.id}>{w.id}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label>Description</label>
                  <textarea className="textarea-input" style={{ minHeight: 74 }} placeholder="Additional details..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
                {isStaff && (
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                    <input type="checkbox" checked={form.is_public} onChange={(e) => setForm({ ...form, is_public: e.target.checked })} />
                    Publish to public city calendar (visible to all citizens)
                  </label>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Event'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
