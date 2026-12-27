import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookmarkPlus,
  Check,
  Clock,
  FolderOpen,
  GitCompareArrows,
  Layers,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  AnimatedNumber,
  EmptyState,
  GlassCard,
  MagneticButton,
  PageHeader,
  Pill,
  SkeletonBlock,
} from '../components/ui.jsx';
import { formatDate, formatNumber, inr, inrCompact } from '../lib/format.js';

const EASE = [0.22, 1, 0.36, 1];
const ADMIN_KEY_STORAGE = 'cloudwise:admin-key';

function readAdminKey() {
  try {
    return window.sessionStorage.getItem(ADMIN_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

function writeAdminKey(value) {
  try {
    if (value) window.sessionStorage.setItem(ADMIN_KEY_STORAGE, value);
    else window.sessionStorage.removeItem(ADMIN_KEY_STORAGE);
  } catch {
    // Private mode can block sessionStorage. The prompt still works.
  }
}

function ScenarioSkeleton() {
  return (
    <div className="scenario-card glass">
      <SkeletonBlock width={42} height={42} radius={13} />
      <div className="scenario-skeleton-lines">
        <SkeletonBlock width="62%" height={22} />
        <SkeletonBlock width="42%" height={14} />
        <SkeletonBlock width="100%" height={72} radius={14} />
        <SkeletonBlock width="86%" height={36} radius={12} />
      </div>
    </div>
  );
}

export default function SavedScenariosPage() {
  const navigate = useNavigate();
  const {
    workload,
    estimate,
    scenarios,
    scenariosLoading,
    scenariosError,
    refreshScenarios,
    saving,
    saveScenario,
    deleteScenario,
    seedDemoScenarios,
    seeding,
    compareIds,
    toggleCompare,
    applyWorkload,
    addToast,
    health,
  } = useApp();
  const [confirmingId, setConfirmingId] = useState(null);

  const draftRec = estimate.recommendation;
  const draftMetrics = estimate.metrics;
  const isMongo = health?.database?.mode === 'mongodb-atlas';
  const compared = scenarios.filter((scenario) => compareIds.includes(scenario.id));

  const openScenario = (scenario) => {
    const loaded = applyWorkload(scenario.workload);
    if (loaded) {
      addToast(`Loaded “${scenario.name}” into the estimator.`, 'success');
      navigate('/estimator');
    } else {
      addToast('This saved workload could not be loaded.', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!readAdminKey()) {
      const entered = window.prompt('Enter the admin key to delete a scenario. Ask the project owner for it.');
      if (!entered) return;
      writeAdminKey(entered.trim());
    }
    const ok = await deleteScenario(id, readAdminKey());
    if (ok) {
      setConfirmingId(null);
    } else {
      writeAdminKey('');
    }
  };

  const handleSeed = async () => {
    await seedDemoScenarios();
  };

  return (
    <div className="page saved-page">
      <PageHeader
        eyebrow="Saved Scenarios"
        title="Your decision library."
        description="Keep each workload with its recommendation, monthly costs and elasticity snapshot. Reopen a scenario, or pick up to three and compare them side by side."
        actions={
          <>
            <MagneticButton variant="secondary" icon={RefreshCw} onClick={() => refreshScenarios()} disabled={scenariosLoading}>
              {scenariosLoading ? 'Refreshing…' : 'Refresh'}
            </MagneticButton>
            <MagneticButton to="/estimator" icon={Plus}>
              New scenario
            </MagneticButton>
          </>
        }
      />

      {/* Current draft */}
      <GlassCard className="draft-card" hover={false}>
        <div className="draft-main">
          <span className="draft-icon"><Layers size={20} aria-hidden="true" /></span>
          <div>
            <span className="eyebrow">Working draft · auto-saved in this browser</span>
            <h2>{workload.name}</h2>
            <div className="draft-tags">
              <Pill tone="blue">{draftRec.serviceModel}</Pill>
              <Pill tone="violet">{draftRec.deploymentModel}</Pill>
              <Pill tone="slate">{estimate.traffic.templateName}</Pill>
              <Pill tone={isMongo ? 'green' : 'amber'}>{isMongo ? 'MongoDB Atlas connected' : 'Local JSON store'}</Pill>
            </div>
          </div>
        </div>
        <div className="draft-side">
          <div className="draft-cost">
            <span>Monthly estimate</span>
            <strong><AnimatedNumber value={draftMetrics.monthlyCost} format={(value) => inr(value)} /></strong>
            <small>{draftMetrics.recommendedOptionName} · {formatNumber(workload.peakRps)} req/s peak</small>
          </div>
          <div className="draft-actions">
            <Link to="/estimator" className="btn btn-secondary btn-sm">
              <ArrowUpRight size={15} aria-hidden="true" />
              <span>Open in estimator</span>
            </Link>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => saveScenario()} disabled={saving}>
              {saving ? <span className="spinner-dot" aria-hidden="true" /> : <BookmarkPlus size={15} aria-hidden="true" />}
              <span>{saving ? 'Saving…' : 'Save this draft'}</span>
            </button>
          </div>
        </div>
      </GlassCard>

      {scenariosError && (
        <div className="inline-alert" role="alert">
          <WifiOff size={17} aria-hidden="true" />
          <div>
            <strong>Saved scenarios could not be loaded.</strong>
            <p>{scenariosError} Check that the API is running, or use the local JSON fallback.</p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => refreshScenarios()}>Retry</button>
        </div>
      )}

      {/* Library */}
      {scenariosLoading && scenarios.length === 0 ? (
        <div className="scenario-grid">
          {[0, 1, 2].map((item) => <ScenarioSkeleton key={item} />)}
        </div>
      ) : scenarios.length === 0 ? (
        <GlassCard className="empty-card" hover={false}>
          <EmptyState
            icon={FolderOpen}
            title="No saved scenarios yet"
            text="Save the current draft to keep its recommendation, cost breakdown and elasticity snapshot. Or load three ready-made demo scenarios and try the comparison right away."
          >
            <MagneticButton onClick={() => saveScenario()} icon={BookmarkPlus} disabled={saving}>
              {saving ? 'Saving…' : 'Save current draft'}
            </MagneticButton>
            <MagneticButton variant="secondary" onClick={handleSeed} icon={Sparkles} disabled={seeding}>
              {seeding ? 'Creating demo scenarios…' : 'Load 3 demo scenarios'}
            </MagneticButton>
          </EmptyState>
          <p className="empty-note">
            Without <code>MONGODB_URI</code>, scenarios are stored in <code>.data/scenarios.json</code> on this computer. Add the Atlas connection string to keep them in the cloud.
          </p>
        </GlassCard>
      ) : (
        <>
          <div className="library-head">
            <div>
              <span className="eyebrow">Scenario library</span>
              <h2>{scenarios.length} saved scenario{scenarios.length === 1 ? '' : 's'}</h2>
            </div>
            <div className="library-tools">
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleSeed} disabled={seeding}>
                <Sparkles size={15} aria-hidden="true" />
                <span>{seeding ? 'Adding demos…' : 'Add demo scenarios'}</span>
              </button>
              {compareIds.length > 0 && (
                <Pill tone="cyan" icon={GitCompareArrows}>{compareIds.length} selected to compare</Pill>
              )}
            </div>
          </div>

          <div className="scenario-grid">
            {scenarios.map((scenario, index) => {
              const rec = scenario.estimate.recommendation;
              const metrics = scenario.estimate.metrics;
              const inCompare = compareIds.includes(scenario.id);
              return (
                <motion.div
                  key={scenario.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: Math.min(0.25, index * 0.05), ease: EASE }}
                >
                  <article className={`scenario-card glass ${inCompare ? 'is-compared' : ''}`}>
                    {inCompare && <span className="selected-glow" aria-hidden="true" />}
                    <div className="scenario-card-top">
                      <span className="scenario-icon"><Bookmark size={18} aria-hidden="true" /></span>
                      <span className="scenario-date"><Clock size={13} aria-hidden="true" /> {formatDate(scenario.createdAt)}</span>
                    </div>

                    <h3>{scenario.name}</h3>
                    <div className="scenario-badges">
                      <Pill tone="blue">{rec.serviceModel}</Pill>
                      <Pill tone="violet">{rec.deploymentModel}</Pill>
                      <Pill tone="slate">{scenario.workload.trafficPattern}</Pill>
                    </div>

                    <div className="scenario-cost">
                      <span>Monthly estimate</span>
                      <strong>{inr(metrics.monthlyCost)}</strong>
                      <small>{metrics.recommendedOptionName}</small>
                    </div>

                    <div className="scenario-stats">
                      <div><span>Peak traffic</span><strong>{formatNumber(metrics.peakRps)} <small>req/s</small></strong></div>
                      <div><span>Required peak</span><strong>{metrics.requiredInstancesPeak} <small>Small VMs</small></strong></div>
                      <div><span>SLA breach</span><strong>{metrics.slaBreachHours} <small>h / 24h</small></strong></div>
                      <div><span>Elastic savings</span><strong>{inrCompact(metrics.elasticitySavingsMonthly)} <small>/mo</small></strong></div>
                    </div>

                    <div className="scenario-actions">
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => openScenario(scenario)}>
                        <ArrowUpRight size={15} aria-hidden="true" />
                        <span>Open</span>
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${inCompare ? 'btn-cyan' : 'btn-secondary'}`}
                        onClick={() => toggleCompare(scenario.id)}
                        aria-pressed={inCompare}
                      >
                        {inCompare ? <Check size={15} aria-hidden="true" /> : <GitCompareArrows size={15} aria-hidden="true" />}
                        <span>{inCompare ? 'In compare' : 'Compare'}</span>
                      </button>
                      <span className="scenario-actions-spacer" />
                      {confirmingId === scenario.id ? (
                        <span className="delete-confirm">
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(scenario.id)}>Delete</button>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmingId(null)}>Cancel</button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() => setConfirmingId(scenario.id)}
                          aria-label={`Delete ${scenario.name}`}
                          title="Delete scenario"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </article>
                </motion.div>
              );
            })}
          </div>
        </>
      )}

      <div className="page-footnote">
        <Bookmark size={14} aria-hidden="true" />
        <span>
          Storage: <strong>{isMongo ? 'MongoDB Atlas' : 'local JSON fallback'}</strong>. Saved scenarios are recalculated fresh with the current rule engine when opened.
        </span>
        <Link to="/compare" className="text-link">Open scenario comparison <ArrowRight size={14} aria-hidden="true" /></Link>
      </div>

      {compareIds.length > 0 && (
        <motion.div
          className="compare-dock glass"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE }}
        >
          <div className="compare-dock-info">
            <span className="compare-dock-count">{compareIds.length}</span>
            <div>
              <strong>{compareIds.length === 1 ? '1 scenario selected' : `${compareIds.length} scenarios selected`}</strong>
              <span>{compared.map((scenario) => scenario.name).join(' · ') || 'Loading selection…'}</span>
            </div>
          </div>
          <div className="compare-dock-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => compareIds.forEach((id) => toggleCompare(id))}>
              Clear
            </button>
            <MagneticButton to="/compare" icon={GitCompareArrows} iconAfter={ArrowRight} size="sm">
              Compare scenarios
            </MagneticButton>
          </div>
        </motion.div>
      )}
    </div>
  );
}
