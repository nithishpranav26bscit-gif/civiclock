import React, { useEffect, useState } from 'react';
import {
  X,
  ThumbsUp,
  MapPin,
  Clock,
  MessageSquare,
  History,
  Send,
  Lock,
  Trash2,
  Star,
  Building2,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDateTime, timeAgo, formatActivityLabel } from '../utils/format.js';
import { StatusBadge, PriorityBadge, SlaBadge, Avatar, RoleBadge } from './Badges.jsx';
import { CategoryIcon } from './Icons.jsx';

const STEP_ORDER = ['open', 'triaged', 'in_progress', 'resolved', 'closed'];
const STEP_LABELS = ['Open', 'Triaged', 'In Progress', 'Resolved', 'Closed'];

export default function IssueDetailDrawer({
  issueId,
  meta,
  staffUsers = [],
  onClose,
  onUpdated,
  onDeleted,
  onRequireAuth,
  onToast,
}) {
  const { user, isStaff, isAdmin } = useAuth();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('comments');
  const [commentBody, setCommentBody] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState('');

  const load = async () => {
    if (!issueId) return;
    setLoading(true);
    try {
      const data = await api.getIssue(issueId);
      setDetail(data);
      if (data.issue.satisfaction_rating) {
        setRating(data.issue.satisfaction_rating);
        setFeedback(data.issue.satisfaction_feedback || '');
      }
    } catch (err) {
      onToast?.(err.message || 'Failed to load ticket.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (issueId) {
      setTab('comments');
      setCommentBody('');
      setIsInternal(false);
      load();
    } else {
      setDetail(null);
    }
  }, [issueId]);

  if (!issueId) return null;

  const issue = detail?.issue;
  const comments = detail?.comments || [];
  const activity = detail?.activity || [];
  const stepIndex = issue ? STEP_ORDER.indexOf(issue.status) : 0;

  const handleFieldUpdate = async (patch) => {
    try {
      await api.updateIssue(issueId, patch);
      await load();
      onUpdated?.();
      onToast?.('Ticket updated.', 'success');
    } catch (err) {
      onToast?.(err.message || 'Update failed.', 'error');
    }
  };

  const handleUpvote = async () => {
    if (!user) return onRequireAuth?.();
    try {
      const res = await api.toggleUpvote(issueId);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              issue: { ...prev.issue, has_upvoted: res.has_upvoted, upvotes_count: res.upvotes_count },
            }
          : prev
      );
      onUpdated?.();
    } catch (err) {
      onToast?.(err.message || 'Could not update vote.', 'error');
    }
  };

  const handleComment = async (e) => {
    e.preventDefault();
    if (!user) return onRequireAuth?.();
    if (!commentBody.trim()) return;
    setSubmitting(true);
    try {
      await api.addComment(issueId, { body: commentBody.trim(), is_internal: isStaff && isInternal });
      setCommentBody('');
      setIsInternal(false);
      await load();
      onUpdated?.();
      onToast?.(isInternal ? 'Internal note posted.' : 'Comment added.', 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to post comment.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFeedback = async (e) => {
    e.preventDefault();
    try {
      await api.submitFeedback(issueId, { rating, feedback });
      await load();
      onUpdated?.();
      onToast?.('Thank you for rating our municipal service!', 'success');
    } catch (err) {
      onToast?.(err.message || 'Could not save rating.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete ticket ${issue.ticket_no}? This cannot be undone.`)) return;
    try {
      await api.deleteIssue(issueId);
      onToast?.(`Deleted ${issue.ticket_no}.`, 'info');
      onDeleted?.();
      onClose();
    } catch (err) {
      onToast?.(err.message || 'Could not delete ticket.', 'error');
    }
  };

  const canDelete = issue && (isAdmin || (user && issue.reporter_id === user.id && issue.status === 'open'));
  const canRate =
    issue &&
    user &&
    ['resolved', 'closed'].includes(issue.status) &&
    (issue.reporter_id === user.id || isAdmin) &&
    !issue.satisfaction_rating;

  return (
    <div className="backdrop drawer-mode" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label="Issue details">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            {issue ? <span className="ticket-code">{issue.ticket_no}</span> : <span className="ticket-code">Loading</span>}
            {issue && <StatusBadge status={issue.status} />}
            {issue && <PriorityBadge priority={issue.priority} />}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {canDelete && (
              <button className="icon-btn" onClick={handleDelete} title="Delete ticket" style={{ color: 'var(--danger)' }}>
                <Trash2 size={16} />
              </button>
            )}
            <button className="icon-btn" onClick={onClose} aria-label="Close drawer">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {loading && !issue && (
            <div className="empty-state">
              <div className="spinner" />
              <span>Loading ticket details...</span>
            </div>
          )}

          {issue && (
            <>
              <div>
                <h2 style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.25 }}>{issue.title}</h2>
                <div className="issue-row-sub" style={{ marginTop: 8, gap: 12 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <CategoryIcon category={issue.category} size={14} />
                    <span style={{ textTransform: 'capitalize' }}>{issue.category}</span>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Building2 size={14} />
                    {issue.department_name}
                  </span>
                  <SlaBadge issue={issue} />
                </div>
              </div>

              {/* Lifecycle Stepper */}
              <div className="stepper" aria-label="Resolution progress">
                {STEP_ORDER.map((st, idx) => (
                  <div key={st} className={`step-item ${idx < stepIndex ? 'done' : idx === stepIndex ? 'current' : ''}`}>
                    <div className="step-bar" />
                    <span className="step-label">{STEP_LABELS[idx]}</span>
                  </div>
                ))}
              </div>

              {/* Description & Photo */}
              <div className="card" style={{ background: 'var(--surface-hover)' }}>
                <div className="card-body" style={{ padding: 16 }}>
                  <p style={{ color: 'var(--text)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{issue.description}</p>
                  {issue.photo_url && (
                    <img
                      src={issue.photo_url}
                      alt="Submitted evidence"
                      style={{
                        marginTop: 12,
                        width: '100%',
                        maxHeight: 240,
                        objectFit: 'cover',
                        borderRadius: 10,
                        border: '1px solid var(--border)',
                      }}
                    />
                  )}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)', fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <MapPin size={14} color="var(--accent)" />
                      <strong>{issue.location_text}</strong> · {issue.ward}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Clock size={14} color="var(--accent)" />
                      Reported {formatDateTime(issue.created_at)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Actions bar: Reporter + Upvote */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Avatar name={issue.reporter_name} color={issue.reporter_color} size={32} />
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{issue.reporter_name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Citizen Reporter · {timeAgo(issue.created_at)}</div>
                  </div>
                </div>
                <button className={`upvote-btn ${issue.has_upvoted ? 'active' : ''}`} onClick={handleUpvote}>
                  <ThumbsUp size={14} />
                  <span>{issue.has_upvoted ? 'Supported' : 'Support Issue'}</span>
                  <strong style={{ marginLeft: 2 }}>{issue.upvotes_count}</strong>
                </button>
              </div>

              {/* Staff Triage Controls */}
              {isStaff && (
                <div className="card" style={{ borderColor: 'var(--accent-border)', background: 'var(--accent-soft)' }}>
                  <div className="card-body" style={{ padding: 15 }}>
                    <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent-strong)', marginBottom: 10 }}>
                      Official Triage & Assignment Controls
                    </div>
                    <div className="form-grid">
                      <div className="field">
                        <label>Status</label>
                        <select
                          className="select-input"
                          value={issue.status}
                          onChange={(e) => handleFieldUpdate({ status: e.target.value })}
                        >
                          <option value="open">Open</option>
                          <option value="triaged">Triaged</option>
                          <option value="in_progress">In Progress</option>
                          <option value="resolved">Resolved</option>
                          <option value="closed">Closed</option>
                        </select>
                      </div>
                      <div className="field">
                        <label>Priority</label>
                        <select
                          className="select-input"
                          value={issue.priority}
                          onChange={(e) => handleFieldUpdate({ priority: e.target.value })}
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                          <option value="critical">Critical</option>
                        </select>
                      </div>
                      <div className="field">
                        <label>Department</label>
                        <select
                          className="select-input"
                          value={issue.department_id}
                          onChange={(e) => handleFieldUpdate({ department_id: Number(e.target.value) })}
                        >
                          {(meta?.departments || []).map((d) => (
                            <option key={d.id} value={d.id}>{d.name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="field">
                        <label>Assigned Officer</label>
                        <select
                          className="select-input"
                          value={issue.assigned_to || ''}
                          onChange={(e) => handleFieldUpdate({ assigned_to: e.target.value ? Number(e.target.value) : null })}
                        >
                          <option value="">Unassigned</option>
                          {staffUsers.map((u) => (
                            <option key={u.id} value={u.id}>{u.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Citizen Feedback Rating */}
              {issue.satisfaction_rating ? (
                <div className="card" style={{ borderColor: 'rgba(5, 150, 105, 0.3)', background: 'var(--status-resolved-bg)' }}>
                  <div className="card-body" style={{ padding: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                      <strong style={{ fontSize: 13, color: 'var(--status-resolved-fg)' }}>Citizen Service Rating</strong>
                      <div style={{ display: 'flex', gap: 2 }}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            size={15}
                            fill={n <= issue.satisfaction_rating ? '#F59E0B' : 'none'}
                            color={n <= issue.satisfaction_rating ? '#F59E0B' : '#94A3B8'}
                          />
                        ))}
                      </div>
                    </div>
                    {issue.satisfaction_feedback && (
                      <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>“{issue.satisfaction_feedback}”</p>
                    )}
                  </div>
                </div>
              ) : (
                canRate && (
                  <form className="card" onSubmit={handleFeedback}>
                    <div className="card-body" style={{ padding: 15, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <strong style={{ fontSize: 13.5 }}>How satisfied are you with this resolution?</strong>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            type="button"
                            key={n}
                            onClick={() => setRating(n)}
                            style={{ border: 'none', background: 'transparent', padding: 2 }}
                          >
                            <Star size={22} fill={n <= rating ? '#F59E0B' : 'none'} color={n <= rating ? '#F59E0B' : '#94A3B8'} />
                          </button>
                        ))}
                      </div>
                      <input
                        className="text-input"
                        placeholder="Optional comment about the crew's work..."
                        value={feedback}
                        onChange={(e) => setFeedback(e.target.value)}
                      />
                      <div>
                        <button type="submit" className="btn btn-primary btn-sm">Submit Rating</button>
                      </div>
                    </div>
                  </form>
                )
              )}

              {/* Comments / Activity Tabs */}
              <div>
                <div className="segmented" style={{ marginBottom: 14 }}>
                  <button className={tab === 'comments' ? 'active' : ''} onClick={() => setTab('comments')}>
                    <MessageSquare size={14} />
                    Updates & Comments ({comments.length})
                  </button>
                  <button className={tab === 'activity' ? 'active' : ''} onClick={() => setTab('activity')}>
                    <History size={14} />
                    Audit Trail ({activity.length})
                  </button>
                </div>

                {tab === 'comments' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div className="comment-list">
                      {comments.length === 0 ? (
                        <div style={{ padding: '18px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                          No updates posted yet.
                        </div>
                      ) : (
                        comments.map((c) => (
                          <div key={c.id} className={`comment-card ${c.is_internal ? 'internal' : ''}`}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, gap: 8 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <Avatar name={c.author_name} color={c.author_color} size={24} />
                                <strong style={{ fontSize: 12.5 }}>{c.author_name}</strong>
                                <RoleBadge role={c.author_role} />
                                {Boolean(c.is_internal) && (
                                  <span className="badge" style={{ background: 'rgba(217, 119, 6, 0.16)', color: '#B45309' }}>
                                    <Lock size={10} /> Internal Note
                                  </span>
                                )}
                              </div>
                              <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{timeAgo(c.created_at)}</span>
                            </div>
                            <p style={{ fontSize: 13, lineHeight: 1.55, color: 'var(--text)' }}>{c.body}</p>
                          </div>
                        ))
                      )}
                    </div>

                    <form onSubmit={handleComment} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <textarea
                        className="textarea-input"
                        style={{ minHeight: 74 }}
                        placeholder={user ? (isInternal ? 'Write an internal note visible only to staff...' : 'Post a public update or question...') : 'Sign in to post a comment...'}
                        value={commentBody}
                        onChange={(e) => setCommentBody(e.target.value)}
                      />
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                        {isStaff ? (
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--text-secondary)', cursor: 'pointer' }}>
                            <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} />
                            <Lock size={12} /> Internal staff note only
                          </label>
                        ) : (
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Comments are visible to citizens and officers.</span>
                        )}
                        <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
                          <Send size={13} />
                          {user ? (isInternal ? 'Add Internal Note' : 'Post Comment') : 'Sign in to Comment'}
                        </button>
                      </div>
                    </form>
                  </div>
                ) : (
                  <div className="activity-list">
                    {activity.map((a) => (
                      <div key={a.id} className="activity-row">
                        <span className="activity-dot" />
                        <div style={{ flex: 1 }}>
                          <strong>{a.actor_name}</strong> {formatActivityLabel(a)}
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{formatDateTime(a.created_at)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
