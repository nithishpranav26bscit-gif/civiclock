import React, { useMemo, useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { STATUS_META, PRIORITY_META } from '../utils/format.js';
import { StatusBadge, PriorityBadge } from './Badges.jsx';

export const DEFAULT_WARDS = [
  { id: 'Ward 1 - Northgate', short: 'Northgate', color: '#1E40AF', bounds: { x: 8, y: 8, w: 38, h: 40 } },
  { id: 'Ward 2 - Civic Core', short: 'Civic Core', color: '#0F4C81', bounds: { x: 46, y: 8, w: 26, h: 40 } },
  { id: 'Ward 3 - Eastbrook', short: 'Eastbrook', color: '#2563EB', bounds: { x: 72, y: 8, w: 20, h: 40 } },
  { id: 'Ward 4 - Riverside', short: 'Riverside', color: '#0284C7', bounds: { x: 8, y: 48, w: 32, h: 44 } },
  { id: 'Ward 5 - Midtown', short: 'Midtown', color: '#0369A1', bounds: { x: 40, y: 48, w: 30, h: 44 } },
  { id: 'Ward 6 - Southpark', short: 'Southpark', color: '#1D4ED8', bounds: { x: 70, y: 48, w: 22, h: 44 } },
];

export default function WardMap({
  issues = [],
  wards = DEFAULT_WARDS,
  selectedWard = 'all',
  onSelectWard,
  onSelectIssue,
  pinMode = false,
  pinPosition = { x: 50, y: 50 },
  onPinChange,
  compact = false,
  colorBy = 'status',
}) {
  const [hoveredIssue, setHoveredIssue] = useState(null);

  const wardCounts = useMemo(() => {
    const map = {};
    for (const iss of issues) {
      if (!map[iss.ward]) map[iss.ward] = { total: 0, active: 0 };
      map[iss.ward].total += 1;
      if (['open', 'triaged', 'in_progress'].includes(iss.status)) {
        map[iss.ward].active += 1;
      }
    }
    return map;
  }, [issues]);

  const handleSvgClick = (e) => {
    if (!pinMode || !onPinChange) return;
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    const x = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(8, Math.min(92, ((e.clientY - rect.top) / rect.height) * 100));

    const hitWard = wards.find(
      (w) =>
        x >= w.bounds.x &&
        x <= w.bounds.x + w.bounds.w &&
        y >= w.bounds.y &&
        y <= w.bounds.y + w.bounds.h
    );
    onPinChange({
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      ward: hitWard ? hitWard.id : undefined,
    });
  };

  const getPinColor = (issue) => {
    if (colorBy === 'priority') {
      return PRIORITY_META[issue.priority]?.color || '#0F4C81';
    }
    return STATUS_META[issue.status]?.color || '#1D4ED8';
  };

  const legendItems =
    colorBy === 'priority'
      ? [
          { label: 'Critical', color: '#B91C1C' },
          { label: 'High', color: '#C2410C' },
          { label: 'Medium', color: '#0369A1' },
          { label: 'Low', color: '#475569' },
        ]
      : [
          { label: 'Open', color: '#DC2626' },
          { label: 'Triaged', color: '#D97706' },
          { label: 'In Progress', color: '#1D4ED8' },
          { label: 'Resolved / Closed', color: '#059669' },
        ];

  return (
    <div className="ward-map-shell">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid meet"
        className="ward-map-svg"
        style={{
          maxHeight: compact ? 260 : 540,
          cursor: pinMode ? 'crosshair' : 'default',
        }}
        onClick={handleSvgClick}
        role="img"
        aria-label={pinMode ? 'Click to place issue location pin on the city ward map' : 'Interactive CivicDesk city ward map'}
      >
        <defs>
          <pattern id="cityGrid" width="5" height="5" patternUnits="userSpaceOnUse">
            <path d="M 5 0 L 0 0 0 5" fill="none" stroke="var(--map-grid)" strokeWidth="0.18" />
          </pattern>
        </defs>

        <rect x="0" y="0" width="100" height="100" fill="var(--map-land)" />
        <rect x="0" y="0" width="100" height="100" fill="url(#cityGrid)" />

        {/* Civic parks */}
        <path d="M 14 14 Q 20 11 27 16 Q 29 22 21 24 Q 13 22 14 14 Z" fill="var(--map-park)" opacity="0.88" />
        <path d="M 73 56 Q 82 53 88 60 Q 87 72 78 73 Q 71 67 73 56 Z" fill="var(--map-park)" opacity="0.88" />
        <rect x="52" y="13" width="12" height="8" rx="3" fill="var(--map-park)" opacity="0.72" />

        {/* Riverfront waterway */}
        <path
          d="M 0 54 C 14 52, 22 61, 34 57 C 42 54, 46 66, 38 78 C 30 90, 18 93, 0 90 Z"
          fill="var(--map-water)"
          stroke="var(--map-water-stroke)"
          strokeWidth="0.45"
          opacity="0.82"
        />

        {/* Ward districts */}
        {wards.map((ward) => {
          const isSelected = selectedWard === ward.id;
          const isDimmed = selectedWard !== 'all' && !isSelected && !pinMode;
          const stats = wardCounts[ward.id] || { total: 0, active: 0 };

          return (
            <g
              key={ward.id}
              className="map-ward-zone"
              opacity={isDimmed ? 0.35 : 1}
              onClick={(e) => {
                if (!pinMode && onSelectWard) {
                  e.stopPropagation();
                  onSelectWard(isSelected ? 'all' : ward.id);
                }
              }}
            >
              <rect
                x={ward.bounds.x}
                y={ward.bounds.y}
                width={ward.bounds.w}
                height={ward.bounds.h}
                rx="1.8"
                fill={ward.color}
                fillOpacity={isSelected ? 0.14 : 0.045}
                stroke={ward.color}
                strokeWidth={isSelected ? 0.75 : 0.35}
                strokeDasharray={isSelected ? 'none' : '1.4 0.9'}
              />
              <text
                x={ward.bounds.x + 2.2}
                y={ward.bounds.y + 4.4}
                fontSize={compact ? '2.8' : '2.25'}
                fontWeight="700"
                fill={ward.color}
                opacity="0.92"
                style={{ pointerEvents: 'none', letterSpacing: '0.025em' }}
              >
                {ward.short.toUpperCase()}
              </text>
              {!pinMode && !compact && (
                <text
                  x={ward.bounds.x + 2.2}
                  y={ward.bounds.y + 7.2}
                  fontSize="1.8"
                  fontWeight="500"
                  fill="var(--text-muted)"
                  style={{ pointerEvents: 'none' }}
                >
                  {stats.active} active · {stats.total} total
                </text>
              )}
            </g>
          );
        })}

        {/* Arterial roads */}
        <g stroke="var(--map-road)" strokeLinecap="round" style={{ pointerEvents: 'none' }}>
          <line x1="4" y1="48" x2="96" y2="48" strokeWidth="1.25" />
          <line x1="46" y1="4" x2="46" y2="96" strokeWidth="1.15" />
          <line x1="4" y1="26" x2="96" y2="26" strokeWidth="0.6" opacity="0.9" />
          <line x1="4" y1="71" x2="96" y2="71" strokeWidth="0.6" opacity="0.9" />
          <line x1="25" y1="4" x2="25" y2="96" strokeWidth="0.55" opacity="0.85" />
          <line x1="72" y1="4" x2="72" y2="96" strokeWidth="0.8" opacity="0.92" />
          <path d="M 10 92 Q 50 56 92 12" fill="none" strokeWidth="0.5" opacity="0.6" />
        </g>

        {/* Issue Pins */}
        {!pinMode &&
          issues.map((issue) => {
            const color = getPinColor(issue);
            const isCritical = issue.priority === 'critical' && ['open', 'triaged', 'in_progress'].includes(issue.status);
            const cx = Math.max(8, Math.min(92, Number(issue.map_x) || 50));
            const cy = Math.max(8, Math.min(92, Number(issue.map_y) || 50));

            return (
              <g
                key={issue.id}
                className="map-pin"
                onMouseEnter={() => setHoveredIssue(issue)}
                onMouseLeave={() => setHoveredIssue((cur) => (cur?.id === issue.id ? null : cur))}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectIssue?.(issue);
                }}
              >
                {isCritical && (
                  <circle cx={cx} cy={cy} r="3.4" fill={color} opacity="0.22">
                    <animate attributeName="r" values="2.2;4.4;2.2" dur="2s" repeatCount="indefinite" />
                    <animate attributeName="opacity" values="0.35;0.05;0.35" dur="2s" repeatCount="indefinite" />
                  </circle>
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={compact ? '2.1' : '1.9'}
                  fill={color}
                  stroke="#FFFFFF"
                  strokeWidth="0.55"
                />
              </g>
            );
          })}

        {pinMode && pinPosition && (
          <g style={{ pointerEvents: 'none' }}>
            <circle cx={pinPosition.x} cy={pinPosition.y} r="4.5" fill="#1D4ED8" opacity="0.18" />
            <circle cx={pinPosition.x} cy={pinPosition.y} r="2.2" fill="#1D4ED8" stroke="#FFFFFF" strokeWidth="0.6" />
          </g>
        )}
      </svg>

      {!pinMode && !compact && (
        <div className="map-legend">
          <strong style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text)' }}>
            {colorBy === 'priority' ? 'Priority' : 'Status'}
          </strong>
          {legendItems.map((item) => (
            <div className="map-legend-row" key={item.label}>
              <span className="map-legend-dot" style={{ background: item.color }} />
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      )}

      {pinMode && (
        <div className="map-pin-hint">
          <Navigation size={12} color="var(--accent)" />
          <span>Click anywhere on the map to pin location ({pinPosition.x.toFixed(0)}, {pinPosition.y.toFixed(0)})</span>
        </div>
      )}

      {!pinMode && hoveredIssue && (
        <div className="map-tooltip">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 5 }}>
            <span className="ticket-code">{hoveredIssue.ticket_no}</span>
            <PriorityBadge priority={hoveredIssue.priority} />
          </div>
          <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>{hoveredIssue.title}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 6 }}>
            <MapPin size={12} />
            {hoveredIssue.location_text}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <StatusBadge status={hoveredIssue.status} />
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Click pin to inspect</span>
          </div>
        </div>
      )}
    </div>
  );
}
