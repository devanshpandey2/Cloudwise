import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  ArrowLeft,
  Bookmark,
  BookmarkPlus,
  CloudCog,
  GitCompareArrows,
  Info,
  IndianRupee,
  LayoutDashboard,
  LoaderCircle,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import Logo from './Logo.jsx';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/estimator', label: 'Workload Estimator', icon: SlidersHorizontal },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { to: '/recommendations', label: 'Recommendations', icon: Sparkles },
      { to: '/cost-comparison', label: 'Cost Comparison', icon: IndianRupee },
      { to: '/elasticity', label: 'Elasticity Simulator', icon: Activity },
    ],
  },
  {
    label: 'Scenarios',
    items: [
      { to: '/scenarios', label: 'Saved Scenarios', icon: Bookmark },
      { to: '/compare', label: 'Scenario Comparison', icon: GitCompareArrows },
    ],
  },
  {
    label: 'Learn',
    items: [
      { to: '/how-we-decide', label: 'How We Decide', icon: Scale },
      { to: '/about', label: 'About CloudWise', icon: Info },
    ],
  },
];

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/estimator': 'Workload Estimator',
  '/recommendations': 'Cloud Recommendations',
  '/cost-comparison': 'Cost Comparison',
  '/elasticity': 'Elasticity Simulator',
  '/scenarios': 'Saved Scenarios',
  '/compare': 'Scenario Comparison',
  '/how-we-decide': 'How We Decide',
  '/about': 'About CloudWise',
};

function readCollapsed() {
  try {
    return window.localStorage.getItem('cloudwise:sidebar') === 'collapsed';
  } catch {
    return false;
  }
}

export default function AppLayout() {
  const location = useLocation();
  const outlet = useOutlet();
  const reduce = useReducedMotion();
  const { workload, apiStatus, engineSource, saving, saveScenario, health } = useApp();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem('cloudwise:sidebar', collapsed ? 'collapsed' : 'open');
    } catch {
      // Ignore localStorage errors.
    }
  }, [collapsed]);

  useEffect(() => {
    setMobileOpen(false);
    if (location.hash) {
      const timer = window.setTimeout(() => {
        document.querySelector(location.hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    return undefined;
  }, [location.pathname, location.hash]);

  const pageTitle = PAGE_TITLES[location.pathname] || 'CloudWise';
  useEffect(() => {
    document.title = `${pageTitle} · CloudWise`;
  }, [pageTitle]);

  const engineLabel =
    apiStatus === 'checking'
      ? 'Checking engine'
      : engineSource === 'server'
        ? 'Rule engine live'
        : apiStatus === 'offline'
          ? 'Local engine fallback'
          : 'Estimating locally';

  const storageLabel =
    health?.database?.mode === 'mongodb-atlas'
      ? 'MongoDB Atlas connected'
      : 'Local JSON store (dev)';

  const handleQuickSave = async () => {
    await saveScenario();
  };

  return (
    <div className={`app-shell ${collapsed ? 'is-collapsed' : ''}`}>
      <AnimatePresence>
        {mobileOpen && (
          <motion.button
            type="button"
            className="sidebar-backdrop"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
        )}
      </AnimatePresence>

      <aside className={`sidebar ${mobileOpen ? 'is-open' : ''}`} aria-label="Primary navigation">
        <div className="sidebar-brand">
          <Logo size={36} compact={collapsed} />
          <button
            type="button"
            className="sidebar-collapse"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
          <button
            type="button"
            className="sidebar-mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X size={19} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_GROUPS.map((group) => (
            <div className="nav-group" key={group.label}>
              <p className="nav-group-label">{group.label}</p>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) => `nav-item ${isActive ? 'is-active' : ''}`}
                  >
                    <Icon size={18} aria-hidden="true" />
                    <span className="nav-item-label">{item.label}</span>
                    <span className="nav-item-dot" aria-hidden="true" />
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="sidebar-system">
            <span className="sidebar-system-icon">
              <CloudCog size={16} aria-hidden="true" />
            </span>
            <div>
              <strong>ABES Cloud · v2026.1</strong>
              <span>{storageLabel}</span>
            </div>
          </div>
          <Link to="/" className="sidebar-home">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Back to landing</span>
          </Link>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="topbar-menu"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <div className="topbar-titles">
              <span className="topbar-crumb">CloudWise / Workspace</span>
              <strong>{pageTitle}</strong>
            </div>
          </div>

          <div className="topbar-right">
            <span className="topbar-workload" title="Current workload draft">
              <span className="topbar-workload-dot" />
              <span className="topbar-workload-name">{workload.name}</span>
            </span>
            <span className={`engine-chip engine-${engineSource === 'server' ? 'live' : apiStatus === 'offline' ? 'fallback' : 'local'}`}>
              <span className="engine-chip-dot" />
              <span className="engine-chip-label">{engineLabel}</span>
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm topbar-save"
              onClick={handleQuickSave}
              disabled={saving}
              title="Save the current workload draft"
            >
              {saving ? <LoaderCircle size={15} className="spin" /> : <BookmarkPlus size={15} />}
              <span className="btn-label">{saving ? 'Saving…' : 'Save scenario'}</span>
            </button>
          </div>
        </header>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            className="page-transition"
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 1 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {outlet}
          </motion.div>
        </AnimatePresence>

        <footer className="app-footer">
          <span>CloudWise · Make smarter cloud decisions.</span>
          <span>Fictional ABES Cloud rate card · educational simulation, not real provisioning.</span>
        </footer>
      </div>
    </div>
  );
}
