import React, { useEffect, useState } from 'react';
import { Database, Users, Building2, Save, Briefcase, Pencil, Plus } from 'lucide-react';
import { api } from '../api.js';
import { formatBytes } from '../utils/format.js';
import { Avatar, RoleBadge } from '../components/Badges.jsx';
import EditServiceModal from '../components/EditServiceModal.jsx';

export default function AdminView({ onRefreshMeta, onToast }) {
  const [departments, setDepartments] = useState([]);
  const [users, setUsers] = useState([]);
  const [services, setServices] = useState([]);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingDeptId, setSavingDeptId] = useState(null);
  const [editingService, setEditingService] = useState(undefined); // undefined=closed, null=new, obj=edit

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dRes, uRes, sRes, hRes] = await Promise.all([
        api.listDepartments(),
        api.listUsers(),
        api.listGovServices({ sort: 'name' }),
        api.health(),
      ]);
      setDepartments(dRes.departments || []);
      setUsers(uRes.users || []);
      setServices(sRes.services || []);
      setHealth(hRes);
    } catch (err) {
      onToast?.(err.message || 'Failed to load admin console.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveDept = async (dept) => {
    setSavingDeptId(dept.id);
    try {
      await api.updateDepartment(dept.id, {
        head_name: dept.head_name,
        sla_hours: Number(dept.sla_hours),
      });
      await onRefreshMeta?.();
      onToast?.(`Updated ${dept.name} settings.`, 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to save department.', 'error');
    } finally {
      setSavingDeptId(null);
    }
  };

  const handleUserChange = async (userId, patch) => {
    try {
      await api.updateUser(userId, patch);
      await loadAll();
      onToast?.('User permissions updated.', 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to update user.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state">
          <div className="spinner" />
          <span>Loading municipal administration console...</span>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Administration Console</h1>
          <p className="page-subtitle">
            Manage municipal department SLAs, staff roles, and SQLite database status.
          </p>
        </div>
      </div>

      {/* System Telemetry */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Database Engine</span>
            <div className="kpi-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
              <Database size={18} />
            </div>
          </div>
          <div className="kpi-value" style={{ fontSize: 22 }}>SQLite</div>
          <div className="kpi-meta">{health?.engine} · {formatBytes(health?.dbSizeBytes)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Issues Stored</span>
            <div className="kpi-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
              <Database size={18} />
            </div>
          </div>
          <div className="kpi-value">{health?.counts?.issues ?? 0}</div>
          <div className="kpi-meta">{health?.counts?.comments ?? 0} comments logged</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Registered Accounts</span>
            <div className="kpi-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
              <Users size={18} />
            </div>
          </div>
          <div className="kpi-value">{users.length}</div>
          <div className="kpi-meta">{users.filter((u) => u.role !== 'citizen').length} staff & admin officers</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Active Departments</span>
            <div className="kpi-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
              <Building2 size={18} />
            </div>
          </div>
          <div className="kpi-value">{departments.length}</div>
          <div className="kpi-meta">{health?.counts?.announcements ?? 0} public notices</div>
        </div>
      </section>

      {/* Government Services Eligibility & Info Manager */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Briefcase size={17} color="var(--accent)" />
              Government Services &amp; Eligibility Manager
            </h3>
            <p className="card-sub">Update age limits, residency rules, income caps, required documents &amp; fees</p>
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => setEditingService(null)}>
            <Plus size={14} /> Add Service
          </button>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Service</th>
                <th>Age Requirement</th>
                <th>Residency Requirement</th>
                <th>Fee / SLA</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {services.map((svc) => (
                <tr key={svc.id}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{svc.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{svc.category} · {svc.required_docs.length} docs</div>
                  </td>
                  <td style={{ fontSize: 12.5 }}>{svc.age_requirement}</td>
                  <td style={{ fontSize: 12.5, maxWidth: 260 }}>{svc.residency_requirement}</td>
                  <td>
                    <span className="ticket-code">{svc.fee_amount}</span>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>{svc.processing_time}</div>
                  </td>
                  <td>
                    <button className="btn btn-secondary btn-sm" onClick={() => setEditingService(svc)}>
                      <Pencil size={13} /> Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Department SLA Settings */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <h3 className="card-title">Department SLA Configuration</h3>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Department</th>
                <th>Code</th>
                <th>Department Head</th>
                <th>SLA Target (hrs)</th>
                <th>Load</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {departments.map((d) => (
                <tr key={d.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ width: 10, height: 10, borderRadius: 3, background: d.color }} />
                      <strong>{d.name}</strong>
                    </div>
                  </td>
                  <td><span className="ticket-code">{d.code}</span></td>
                  <td>
                    <input
                      className="text-input"
                      style={{ height: 32, width: 170 }}
                      value={d.head_name}
                      onChange={(e) =>
                        setDepartments((prev) =>
                          prev.map((item) => (item.id === d.id ? { ...item, head_name: e.target.value } : item))
                        )
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min={4}
                      max={720}
                      className="text-input"
                      style={{ height: 32, width: 90 }}
                      value={d.sla_hours}
                      onChange={(e) =>
                        setDepartments((prev) =>
                          prev.map((item) => (item.id === d.id ? { ...item, sla_hours: e.target.value } : item))
                        )
                      }
                    />
                  </td>
                  <td style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    {d.open_issues} open / {d.total_issues} total
                  </td>
                  <td>
                    <button
                      className="btn btn-primary btn-sm"
                      disabled={savingDeptId === d.id}
                      onClick={() => handleSaveDept(d)}
                    >
                      <Save size={13} /> Save
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Users & Roles */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Users & Access Control</h3>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Current Role</th>
                <th>Change Role</th>
                <th>Department Assignment</th>
                <th>Activity</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Avatar name={u.name} color={u.avatar_color} size={30} />
                      <div>
                        <div style={{ fontWeight: 600 }}>{u.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td><RoleBadge role={u.role} /></td>
                  <td>
                    <select
                      className="select-input"
                      style={{ height: 32 }}
                      value={u.role}
                      onChange={(e) => handleUserChange(u.id, { role: e.target.value })}
                    >
                      <option value="citizen">Citizen</option>
                      <option value="staff">Staff Officer</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </td>
                  <td>
                    <select
                      className="select-input"
                      style={{ height: 32 }}
                      value={u.department_id || ''}
                      onChange={(e) =>
                        handleUserChange(u.id, { department_id: e.target.value ? Number(e.target.value) : null })
                      }
                    >
                      <option value="">None</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </td>
                  <td style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    {u.reported_count} reported · {u.assigned_open_count} assigned open
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editingService !== undefined && (
        <EditServiceModal
          service={editingService}
          departments={departments}
          onClose={() => setEditingService(undefined)}
          onSaved={() => loadAll()}
          onToast={onToast}
        />
      )}
    </div>
  );
}
