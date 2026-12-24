import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  Clock,
  CheckCircle2,
  FileText,
  ArrowRight,
  RotateCcw,
  Globe,
  Building2,
  Layers,
  Plus,
  Sparkles,
} from 'lucide-react';
import { api } from '../api.js';
import { ServiceIcon } from '../components/Icons.jsx';

const MODE_META = {
  online: { label: 'Online', icon: Globe, bg: 'var(--status-resolved-bg)', fg: 'var(--status-resolved-fg)' },
  hybrid: { label: 'Online & In-Person', icon: Layers, bg: 'var(--status-progress-bg)', fg: 'var(--status-progress-fg)' },
  in_person: { label: 'In-Person', icon: Building2, bg: 'var(--status-triaged-bg)', fg: 'var(--status-triaged-fg)' },
};

export default function ServicesCatalogView({
  meta,
  onSelectService,
  onOpenRequestsDesk,
  onOpenReport,
  onToast,
}) {
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [deliveryMode, setDeliveryMode] = useState('all');
  const [fee, setFee] = useState('all');
  const [departmentId, setDepartmentId] = useState('all');
  const [sort, setSort] = useState('featured');

  const loadServices = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listGovServices({
        search: search.trim(),
        category,
        delivery_mode: deliveryMode,
        fee,
        department_id: departmentId,
        sort,
      });
      setServices(data.services || []);
      if (category === 'all' && !search.trim() && deliveryMode === 'all' && fee === 'all' && departmentId === 'all') {
        setCategories(data.categories || []);
      } else if (categories.length === 0) {
        setCategories(data.categories || []);
      }
    } catch (err) {
      onToast?.(err.message || 'Could not load government services.', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, category, deliveryMode, fee, departmentId, sort, onToast]);

  useEffect(() => {
    const t = setTimeout(loadServices, 120);
    return () => clearTimeout(t);
  }, [loadServices]);

  const hasFilters = search.trim() || category !== 'all' || deliveryMode !== 'all' || fee !== 'all' || departmentId !== 'all';

  const resetFilters = () => {
    setSearch('');
    setCategory('all');
    setDeliveryMode('all');
    setFee('all');
    setDepartmentId('all');
    setSort('featured');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Government Services Directory</h1>
          <p className="page-subtitle">
            Browse official municipal services, check eligibility requirements &amp; required documents, and apply online.
          </p>
        </div>
        <div className="page-actions">
          <button className="btn btn-secondary" onClick={onOpenRequestsDesk}>
            Track Service Tickets
          </button>
          <button className="btn btn-primary" onClick={onOpenReport}>
            <Plus size={16} /> Report an Issue
          </button>
        </div>
      </div>

      {/* Category Switch Tabs */}
      <div className="catalog-cat-strip">
        <button
          className={`cat-chip ${category === 'all' ? 'active' : ''}`}
          onClick={() => setCategory('all')}
        >
          All Services
        </button>
        {categories.map((c) => (
          <button
            key={c.category}
            className={`cat-chip ${category === c.category ? 'active' : ''}`}
            onClick={() => setCategory(c.category)}
          >
            {c.category}
            <span className="cat-chip-count">{c.count}</span>
          </button>
        ))}
      </div>

      {/* Search & Filter Toolbar */}
      <div className="filter-bar">
        <div style={{ position: 'relative', flex: 1, minWidth: 230 }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: 10.5, color: 'var(--text-muted)' }} />
          <input
            type="search"
            className="text-input"
            style={{ width: '100%', paddingLeft: 36 }}
            placeholder="Search by service name, eligibility, or required document..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search government services"
          />
        </div>

        <select
          className="select-input"
          aria-label="Filter by delivery mode"
          value={deliveryMode}
          onChange={(e) => setDeliveryMode(e.target.value)}
        >
          <option value="all">All Delivery Modes</option>
          <option value="online">Online Only</option>
          <option value="hybrid">Online &amp; In-Person</option>
          <option value="in_person">In-Person Only</option>
        </select>

        <select
          className="select-input"
          aria-label="Filter by fee"
          value={fee}
          onChange={(e) => setFee(e.target.value)}
        >
          <option value="all">All Fees</option>
          <option value="free">Free Services</option>
          <option value="paid">Fee-Based</option>
        </select>

        <select
          className="select-input"
          aria-label="Filter by department"
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
        >
          <option value="all">All Departments</option>
          {(meta?.departments || []).map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>

        <select
          className="select-input"
          aria-label="Sort services"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="featured">Sort: Featured</option>
          <option value="popular">Sort: Most Used</option>
          <option value="name">Sort: A–Z</option>
          <option value="free">Sort: Free First</option>
        </select>

        {hasFilters && (
          <button className="btn btn-ghost btn-sm" onClick={resetFilters}>
            <RotateCcw size={13} /> Reset
          </button>
        )}
      </div>

      {/* Results Count */}
      <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14, fontWeight: 500 }}>
        Showing <strong style={{ color: 'var(--text)' }}>{services.length}</strong> available government service{services.length === 1 ? '' : 's'}
        {category !== 'all' ? ` in ${category}` : ''}
      </div>

      {loading ? (
        <div className="card">
          <div className="empty-state">
            <div className="spinner" />
            <span>Loading government services catalog...</span>
          </div>
        </div>
      ) : services.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <FileText size={28} color="var(--text-muted)" />
            <strong style={{ color: 'var(--text)' }}>No matching government services found</strong>
            <span>Try broadening your search or resetting the filters above.</span>
            <button className="btn btn-secondary btn-sm" onClick={resetFilters}>Reset Filters</button>
          </div>
        </div>
      ) : (
        <div className="catalog-grid">
          {services.map((svc) => {
            const mode = MODE_META[svc.delivery_mode] || MODE_META.online;
            const ModeIcon = mode.icon;
            return (
              <article
                key={svc.id}
                className="catalog-card"
                onClick={() => onSelectService(svc.slug)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectService(svc.slug);
                  }
                }}
              >
                <div className="catalog-card-top">
                  <div className="service-icon-box" style={{ width: 46, height: 46 }}>
                    <ServiceIcon name={svc.icon} size={22} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5 }}>
                    <span className="badge" style={{ background: svc.is_free ? 'var(--status-resolved-bg)' : 'var(--accent-soft)', color: svc.is_free ? 'var(--status-resolved-fg)' : 'var(--accent-strong)' }}>
                      {svc.fee_amount}
                    </span>
                    {svc.is_featured && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10.5, fontWeight: 700, color: 'var(--accent)' }}>
                        <Sparkles size={11} /> Popular
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <div className="catalog-cat-label">{svc.category}</div>
                  <h3 className="catalog-card-title">{svc.name}</h3>
                  <p className="catalog-card-desc">{svc.short_description}</p>
                </div>

                {/* Age, Residency & Required Docs Preview */}
                <div className="catalog-meta-box">
                  <div className="catalog-meta-item">
                    <CheckCircle2 size={13} color="#059669" style={{ flexShrink: 0 }} />
                    <span><strong>Age:</strong> {svc.age_requirement || 'All ages'}</span>
                  </div>
                  <div className="catalog-meta-item">
                    <Building2 size={13} color="var(--accent)" style={{ flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      <strong>Residency:</strong> {svc.residency_requirement || 'City resident'}
                    </span>
                  </div>
                  <div className="catalog-meta-item">
                    <FileText size={13} color="var(--accent)" style={{ flexShrink: 0 }} />
                    <span><strong>{svc.required_docs.length}</strong> required docs · <Clock size={11} style={{ display: 'inline', verticalAlign: '-1px' }} /> {svc.processing_time}</span>
                  </div>
                </div>

                <div className="catalog-card-footer">
                  <span className="badge" style={{ background: mode.bg, color: mode.fg, fontSize: 11 }}>
                    <ModeIcon size={11} /> {mode.label}
                  </span>
                  <span className="catalog-card-cta">
                    View Details <ArrowRight size={14} />
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
