import React, { useMemo, useState } from 'react';
import { MapPin, Layers, Plus } from 'lucide-react';
import WardMap from '../components/WardMap.jsx';
import { StatusBadge, PriorityBadge } from '../components/Badges.jsx';
import { timeAgo } from '../utils/format.js';

export default function MapView({ issues, meta, onSelectIssue, onOpenReport }) {
  const [selectedWard, setSelectedWard] = useState('all');
  const [colorBy, setColorBy] = useState('status');
  const [statusFilter, setStatusFilter] = useState('active');

  const filteredIssues = useMemo(() => {
    return (issues || []).filter((iss) => {
      if (selectedWard !== 'all' && iss.ward !== selectedWard) return false;
      if (statusFilter === 'active' && !['open', 'triaged', 'in_progress'].includes(iss.status)) return false;
      if (statusFilter === 'resolved' && !['resolved', 'closed'].includes(iss.status)) return false;
      return true;
    });
  }, [issues, selectedWard, statusFilter]);

  const mapIssues = useMemo(() => {
    return (issues || []).filter((iss) => {
      if (statusFilter === 'active' && !['open', 'triaged', 'in_progress'].includes(iss.status)) return false;
      if (statusFilter === 'resolved' && !['resolved', 'closed'].includes(iss.status)) return false;
      return true;
    });
  }, [issues, statusFilter]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">City Ward Map</h1>
          <p className="page-subtitle">
            Inspect active service requests across all six municipal districts. Click any ward or pin to filter.
          </p>
        </div>
        <div className="page-actions">
          <div className="segmented">
            <button className={statusFilter === 'active' ? 'active' : ''} onClick={() => setStatusFilter('active')}>Active</button>
            <button className={statusFilter === 'all' ? 'active' : ''} onClick={() => setStatusFilter('all')}>All</button>
            <button className={statusFilter === 'resolved' ? 'active' : ''} onClick={() => setStatusFilter('resolved')}>Resolved</button>
          </div>
          <div className="segmented">
            <button className={colorBy === 'status' ? 'active' : ''} onClick={() => setColorBy('status')}>
              <Layers size={13} /> Status
            </button>
            <button className={colorBy === 'priority' ? 'active' : ''} onClick={() => setColorBy('priority')}>
              Priority
            </button>
          </div>
          <button className="btn btn-primary" onClick={onOpenReport}>
            <Plus size={16} /> Report Here
          </button>
        </div>
      </div>

      <div className="map-layout">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              {selectedWard === 'all' ? 'All Municipal Wards' : selectedWard}
            </h3>
            {selectedWard !== 'all' && (
              <button className="btn btn-secondary btn-sm" onClick={() => setSelectedWard('all')}>
                Show All Wards
              </button>
            )}
          </div>
          <div className="card-body" style={{ padding: 14 }}>
            <WardMap
              issues={mapIssues}
              wards={meta?.wards}
              selectedWard={selectedWard}
              onSelectWard={setSelectedWard}
              onSelectIssue={(iss) => onSelectIssue(iss.id)}
              colorBy={colorBy}
            />
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Visible Tickets ({filteredIssues.length})</h3>
          </div>
          <div style={{ maxHeight: 560, overflowY: 'auto' }}>
            {filteredIssues.length === 0 ? (
              <div className="empty-state">
                <MapPin size={24} color="var(--text-muted)" />
                <span>No tickets in this ward view.</span>
              </div>
            ) : (
              filteredIssues.map((iss) => (
                <button
                  key={iss.id}
                  onClick={() => onSelectIssue(iss.id)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    background: 'transparent',
                    border: 'none',
                    borderBottom: '1px solid var(--border)',
                    padding: '13px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span className="ticket-code">{iss.ticket_no}</span>
                    <PriorityBadge priority={iss.priority} />
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--text)' }}>{iss.title}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <MapPin size={12} /> {iss.location_text}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <StatusBadge status={iss.status} />
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{timeAgo(iss.created_at)}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
