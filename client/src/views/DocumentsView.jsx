import React, { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  Upload,
  Download,
  Trash2,
  Search,
  ShieldCheck,
  Clock,
  X,
  Grid3X3,
  List,
  FileBadge2,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatBytes, timeAgo } from '../utils/format.js';

const DOC_TYPES = [
  { key: 'all', label: 'All Documents' },
  { key: 'permit', label: 'Permits' },
  { key: 'form', label: 'Forms' },
  { key: 'report', label: 'Reports' },
  { key: 'policy', label: 'Policies' },
  { key: 'certificate', label: 'Certificates' },
  { key: 'receipt', label: 'Receipts' },
];

export default function DocumentsView({ onRequireAuth, onToast }) {
  const { user, isAdmin, isStaff } = useAuth();
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [docType, setDocType] = useState('all');
  const [search, setSearch] = useState('');
  const [layout, setLayout] = useState('grid');
  const [modalOpen, setModalOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [form, setForm] = useState({ title: '', doc_type: 'form', description: '', is_public: false });
  const [submitting, setSubmitting] = useState(false);

  const loadDocs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listDocuments({ doc_type: docType, search: search.trim() });
      setDocs(data.documents || []);
    } catch (err) {
      onToast?.(err.message || 'Could not load documents.', 'error');
    } finally {
      setLoading(false);
    }
  }, [docType, search, onToast]);

  useEffect(() => {
    const t = setTimeout(loadDocs, 120);
    return () => clearTimeout(t);
  }, [loadDocs, user]);

  const handleUpload = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      let payload;
      if (file) {
        payload = new FormData();
        payload.append('title', form.title);
        payload.append('doc_type', form.doc_type);
        payload.append('description', form.description);
        payload.append('is_public', String(isStaff && form.is_public));
        payload.append('file', file);
      } else {
        payload = { ...form, is_public: isStaff && form.is_public };
      }
      await api.createDocument(payload);
      setModalOpen(false);
      setFile(null);
      setForm({ title: '', doc_type: 'form', description: '', is_public: false });
      await loadDocs();
      onToast?.('Document saved to CivicDesk Vault.', 'success');
    } catch (err) {
      onToast?.(err.message || 'Upload failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownload = (doc) => {
    if (doc.file_url) {
      const a = document.createElement('a');
      a.href = doc.file_url;
      a.download = doc.file_name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    // Seeded metadata-only template: download clean summary sheet
    const content = [
      'CIVICDESK OFFICIAL DOCUMENT RECORD',
      '===================================',
      `Title: ${doc.title}`,
      `Category: ${doc.doc_type.toUpperCase()}`,
      `File Reference: ${doc.file_name}`,
      `Status: ${doc.status.toUpperCase()}`,
      `Uploaded By: ${doc.uploaded_by_name || 'Municipal Records'}`,
      `Date: ${doc.uploaded_at}`,
      '',
      'Summary:',
      doc.description || 'Official municipal record stored in CivicDesk.',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.file_name.replace(/\.pdf$/i, '.txt');
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onToast?.(`Downloaded record copy for ${doc.title}.`, 'info');
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`Delete "${doc.title}"?`)) return;
    try {
      await api.deleteDocument(doc.id);
      setDocs((prev) => prev.filter((d) => d.id !== doc.id));
      onToast?.('Document removed.', 'info');
    } catch (err) {
      onToast?.(err.message || 'Could not delete document.', 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Documents & Forms</h1>
          <p className="page-subtitle">
            Access official municipal permits, service receipts, certificates, reports, and downloadable forms.
          </p>
        </div>
        <div className="page-actions">
          <div className="segmented">
            <button className={layout === 'grid' ? 'active' : ''} onClick={() => setLayout('grid')}>
              <Grid3X3 size={14} /> Cards
            </button>
            <button className={layout === 'table' ? 'active' : ''} onClick={() => setLayout('table')}>
              <List size={14} /> List
            </button>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => (user ? setModalOpen(true) : onRequireAuth?.())}
          >
            <Upload size={16} /> Upload Document
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="filter-bar">
        <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
          <Search size={15} style={{ position: 'absolute', left: 11, top: 11, color: 'var(--text-muted)' }} />
          <input
            className="text-input"
            style={{ width: '100%', paddingLeft: 34 }}
            placeholder="Search permits, reports, forms..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {DOC_TYPES.map((t) => (
            <button
              key={t.key}
              className={`btn btn-sm ${docType === t.key ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setDocType(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="card">
          <div className="empty-state">
            <div className="spinner" />
            <span>Loading municipal vault...</span>
          </div>
        </div>
      ) : docs.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <FileBadge2 size={28} color="var(--text-muted)" />
            <span>No documents match your filter.</span>
          </div>
        </div>
      ) : layout === 'grid' ? (
        <div className="docs-grid">
          {docs.map((doc) => {
            const canDelete = user && (doc.user_id === user.id || isAdmin);
            return (
              <div key={doc.id} className="doc-card">
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                  <div className="service-icon-box">
                    <FileText size={20} />
                  </div>
                  <span className="badge" style={{ background: doc.status === 'verified' ? 'var(--status-resolved-bg)' : 'var(--status-triaged-bg)', color: doc.status === 'verified' ? 'var(--status-resolved-fg)' : 'var(--status-triaged-fg)' }}>
                    {doc.status === 'verified' ? <ShieldCheck size={11} /> : <Clock size={11} />}
                    {doc.status}
                  </span>
                </div>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent)' }}>
                    {doc.doc_type} {!doc.is_public ? '· Private' : ''}
                  </div>
                  <h3 style={{ fontSize: 15, fontWeight: 700, marginTop: 4, lineHeight: 1.3 }}>{doc.title}</h3>
                  <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.5 }}>
                    {doc.description || doc.file_name}
                  </p>
                </div>
                <div style={{ marginTop: 'auto', paddingTop: 12, borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    {formatBytes(doc.file_size)} · {timeAgo(doc.uploaded_at)}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => handleDownload(doc)}>
                      <Download size={13} /> Download
                    </button>
                    {canDelete && (
                      <button className="icon-btn" style={{ width: 30, height: 30, color: 'var(--danger)' }} onClick={() => handleDelete(doc)} aria-label="Delete document">
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Size</th>
                  <th>Uploaded</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {docs.map((doc) => {
                  const canDelete = user && (doc.user_id === user.id || isAdmin);
                  return (
                    <tr key={doc.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{doc.title}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{doc.file_name}</div>
                      </td>
                      <td><span className="ticket-code" style={{ textTransform: 'uppercase' }}>{doc.doc_type}</span></td>
                      <td>
                        <span className="badge" style={{ background: doc.status === 'verified' ? 'var(--status-resolved-bg)' : 'var(--status-triaged-bg)', color: doc.status === 'verified' ? 'var(--status-resolved-fg)' : 'var(--status-triaged-fg)' }}>
                          {doc.status}
                        </span>
                      </td>
                      <td>{formatBytes(doc.file_size)}</td>
                      <td style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{timeAgo(doc.uploaded_at)}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-secondary btn-sm" onClick={() => handleDownload(doc)}>
                            <Download size={13} /> Download
                          </button>
                          {canDelete && (
                            <button className="btn btn-danger btn-sm" onClick={() => handleDelete(doc)}>
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontSize: 17 }}>Upload Municipal Document</h3>
              <button className="icon-btn" onClick={() => setModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleUpload}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="field">
                  <label>Document Title</label>
                  <input
                    className="text-input"
                    required
                    minLength={3}
                    placeholder="e.g., Sidewalk Repair Permit Application"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Category</label>
                  <select className="select-input" value={form.doc_type} onChange={(e) => setForm({ ...form, doc_type: e.target.value })}>
                    <option value="permit">Permit</option>
                    <option value="form">Form</option>
                    <option value="certificate">Certificate</option>
                    <option value="report">Report</option>
                    <option value="policy">Policy</option>
                    <option value="receipt">Receipt</option>
                  </select>
                </div>
                <div className="field">
                  <label>Description</label>
                  <textarea className="textarea-input" style={{ minHeight: 74 }} placeholder="Short summary of this document..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
                <div className="field">
                  <label>Attach File (optional, max 10 MB)</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                      <Upload size={14} /> {file ? 'Change File' : 'Select File'}
                      <input type="file" hidden onChange={(e) => setFile(e.target.files?.[0] || null)} />
                    </label>
                    {file && <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{file.name} ({formatBytes(file.size)})</span>}
                  </div>
                </div>
                {isStaff && (
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                    <input type="checkbox" checked={form.is_public} onChange={(e) => setForm({ ...form, is_public: e.target.checked })} />
                    Make publicly downloadable for all residents
                  </label>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Uploading...' : 'Save Document'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
