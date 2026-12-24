export const ISSUE_STATUSES = ['open', 'triaged', 'in_progress', 'resolved', 'closed'];

export const STATUS_LABELS = {
  open: 'Open',
  triaged: 'Triaged',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

export const ISSUE_PRIORITIES = ['low', 'medium', 'high', 'critical'];

export const ISSUE_CATEGORIES = [
  { key: 'roads', label: 'Roads & Potholes', departmentCode: 'ROADS', icon: 'construction' },
  { key: 'lighting', label: 'Street Lighting', departmentCode: 'POWER', icon: 'lightbulb' },
  { key: 'water', label: 'Water & Drainage', departmentCode: 'WATER', icon: 'droplets' },
  { key: 'sanitation', label: 'Sanitation & Waste', departmentCode: 'SANIT', icon: 'trash-2' },
  { key: 'parks', label: 'Parks & Trees', departmentCode: 'PARKS', icon: 'trees' },
  { key: 'traffic', label: 'Traffic & Safety', departmentCode: 'TRAFF', icon: 'traffic-cone' },
  { key: 'noise', label: 'Noise & Compliance', departmentCode: 'SANIT', icon: 'volume-2' },
  { key: 'other', label: 'General Civic', departmentCode: 'ROADS', icon: 'clipboard-list' },
];

export const WARDS = [
  { id: 'Ward 1 - Northgate', short: 'Northgate', color: '#3B82F6', bounds: { x: 8, y: 8, w: 40, h: 42 } },
  { id: 'Ward 2 - Civic Core', short: 'Civic Core', color: '#0F766E', bounds: { x: 48, y: 8, w: 26, h: 42 } },
  { id: 'Ward 3 - Eastbrook', short: 'Eastbrook', color: '#6366F1', bounds: { x: 74, y: 8, w: 18, h: 42 } },
  { id: 'Ward 4 - Riverside', short: 'Riverside', color: '#0284C7', bounds: { x: 8, y: 50, w: 32, h: 42 } },
  { id: 'Ward 5 - Midtown', short: 'Midtown', color: '#D97706', bounds: { x: 40, y: 50, w: 30, h: 42 } },
  { id: 'Ward 6 - Southpark', short: 'Southpark', color: '#059669', bounds: { x: 70, y: 50, w: 22, h: 42 } },
];

export const ANNOUNCEMENT_TYPES = ['advisory', 'maintenance', 'emergency', 'update'];

export const PRIORITY_SLA_MULTIPLIER = {
  critical: 0.25,
  high: 0.5,
  medium: 1.0,
  low: 1.5,
};

export function sanitizeCsvCell(value) {
  const str = String(value ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
