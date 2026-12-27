import { lazy, Suspense, useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Box,
  Building2,
  Calculator,
  ChevronDown,
  Cpu,
  Database,
  Gauge,
  HardDrive,
  IndianRupee,
  Info,
  RotateCcw,
  Server,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Users,
  Wifi,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  AnimatedNumber,
  GlassCard,
  MagneticButton,
  PageHeader,
  Pill,
} from '../components/ui.jsx';
import { SceneBoundary, SceneFallback, SceneLoader } from '../components/SceneBoundary.jsx';
import { useIsMobile, usePrefersReducedMotion } from '../lib/hooks.js';
import { formatHour, formatNumber, inr, inrCompact } from '../lib/format.js';
import { RATE_CARD, TRAFFIC_TEMPLATES } from '../../shared/rateCard.js';

const WorkloadPreviewScene = lazy(() => import('../three/WorkloadPreviewScene.jsx'));

const USER_PRESETS = [
  { label: 'Starter · 12', value: 12 },
  { label: 'Growing · 800', value: 800 },
  { label: 'Scale · 4,500', value: 4500 },
];

function RangeField({
  label,
  hint,
  value,
  min,
  max,
  step = 1,
  unit = '',
  icon: Icon,
  onChange,
  formatValue = formatNumber,
}) {
  const id = useId();
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText(String(value));
  }, [value]);

  const percentage = Math.max(0, Math.min(100, ((value - min) / Math.max(1, max - min)) * 100));

  const handleText = (event) => {
    const raw = event.target.value;
    setText(raw);
    if (raw === '') return;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
      onChange(step >= 1 ? Math.round(parsed) : parsed);
    }
  };

  const commit = () => {
    const parsed = text === '' ? value : Number(text);
    const clamped = Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : value;
    const final = step >= 1 ? Math.round(clamped) : clamped;
    onChange(final);
    setText(String(final));
  };

  return (
    <div className="range-field">
      <div className="range-head">
        <label htmlFor={`${id}-range`} className="range-label">
          <span className="range-icon"><Icon size={17} aria-hidden="true" /></span>
          <span>
            <strong>{label}</strong>
            <small>{hint}</small>
          </span>
        </label>
        <div className="range-number">
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={text}
            onChange={handleText}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur();
            }}
            aria-label={`${label} exact value`}
          />
          {unit && <span>{unit}</span>}
        </div>
      </div>
      <input
        id={`${id}-range`}
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ '--pct': `${percentage}%` }}
        aria-valuetext={`${formatValue(value)} ${unit}`}
      />
      <div className="range-scale">
        <span>{formatValue(min)} {unit}</span>
        <span>{formatValue(max)} {unit}</span>
      </div>
    </div>
  );
}

function ToggleCard({ checked, onChange, icon: Icon, title, description, tone = 'blue' }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={`toggle-card tone-${tone} ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle-card-icon"><Icon size={18} aria-hidden="true" /></span>
      <span className="toggle-card-copy">
        <strong>{title}</strong>
        <small>{description}</small>
      </span>
      <span className="switch" aria-hidden="true">
        <span />
      </span>
    </button>
  );
}

function InfoAccordion({ icon: Icon, title, children, defaultOpen = false }) {
  return (
    <details className="info-acc" open={defaultOpen}>
      <summary>
        <span><Icon size={16} aria-hidden="true" /> {title}</span>
        <ChevronDown size={16} aria-hidden="true" className="info-acc-chevron" />
      </summary>
      <div className="info-acc-body">{children}</div>
    </details>
  );
}

export default function EstimatorPage() {
  const isMobile = useIsMobile();
  const prefersReduced = usePrefersReducedMotion();
  const reduce = useReducedMotion() || prefersReduced;
  const { workload, estimate, estimating, updateWorkload, resetWorkload } = useApp();

  if (!estimate) {
    return (
      <div className="page-loader">
        <span className="scene-loader-ring" />
        <p>Loading the estimator…</p>
      </div>
    );
  }

  const { recommendation: rec, metrics, traffic } = estimate;
  const template = TRAFFIC_TEMPLATES.find((item) => item.id === workload.trafficPattern) || TRAFFIC_TEMPLATES[0];
  const previewRacks = Math.min(8, metrics.requiredInstancesPeak);
  const peakHour = traffic.factors.indexOf(Math.max(...traffic.factors));

  return (
    <div className="page estimator-page">
      <PageHeader
        eyebrow="Workload Estimator"
        title="Describe the workload. Watch the system respond."
        description="Move a slider or flip a requirement. CloudWise recalculates the recommendation, the monthly bill, the 3D infrastructure preview and the elasticity outlook in real time."
        actions={
          <>
            <MagneticButton variant="ghost" icon={RotateCcw} onClick={resetWorkload}>
              Reset sample
            </MagneticButton>
            <MagneticButton to="/recommendations" icon={Sparkles} iconAfter={ArrowRight}>
              View recommendation
            </MagneticButton>
          </>
        }
      />

      <div className="estimator-layout">
        {/* ------------------------------------------------------------ Form */}
        <form className="estimator-form" onSubmit={(event) => event.preventDefault()}>
          <GlassCard className="form-card" hover={false}>
            <div className="form-section-head">
              <span className="form-step">01</span>
              <div>
                <h2>Workload profile</h2>
                <p>Give the scenario a name, then describe its size and traffic shape.</p>
              </div>
            </div>

            <div className="field">
              <label htmlFor="scenario-name">Scenario name</label>
              <input
                id="scenario-name"
                className="text-input"
                type="text"
                value={workload.name}
                maxLength={80}
                placeholder="e.g. Campus ERP Portal"
                onChange={(event) => updateWorkload({ name: event.target.value })}
                onBlur={(event) => {
                  if (!event.target.value.trim()) updateWorkload({ name: 'Untitled workload' });
                }}
              />
              <small className="field-hint">This name is used when you save the scenario to your library.</small>
            </div>

            <div className="preset-row" aria-label="Quick user presets">
              <span>Quick set users</span>
              {USER_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  className={`preset-chip ${workload.users === preset.value ? 'is-active' : ''}`}
                  onClick={() => updateWorkload({ users: preset.value })}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <RangeField
              label="Number of users"
              hint="Who will use the application in a typical month?"
              icon={Users}
              value={workload.users}
              min={1}
              max={5000}
              step={1}
              unit="users"
              onChange={(value) => updateWorkload({ users: value })}
            />

            <RangeField
              label="Peak hourly traffic"
              hint="Highest request rate in the 24-hour curve, in requests per second."
              icon={Activity}
              value={workload.peakRps}
              min={1}
              max={3000}
              step={5}
              unit="req/s"
              onChange={(value) => updateWorkload({ peakRps: value })}
            />

            <div className="two-col-fields">
              <RangeField
                label="Storage requirements"
                hint="Data stored at month end."
                icon={HardDrive}
                value={workload.storageGB}
                min={0}
                max={5000}
                step={10}
                unit="GB"
                onChange={(value) => updateWorkload({ storageGB: value })}
              />
              <RangeField
                label="Data transfer out"
                hint="Outbound data per month."
                icon={Wifi}
                value={workload.dataOutGB}
                min={0}
                max={5000}
                step={10}
                unit="GB"
                onChange={(value) => updateWorkload({ dataOutGB: value })}
              />
            </div>

            <div className="field">
              <label htmlFor="traffic-pattern">Traffic pattern template</label>
              <div className="select-wrap">
                <select
                  id="traffic-pattern"
                  className="select-input"
                  value={workload.trafficPattern}
                  onChange={(event) => updateWorkload({ trafficPattern: event.target.value })}
                >
                  {TRAFFIC_TEMPLATES.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
                <ChevronDown size={16} aria-hidden="true" />
              </div>
              <div className="pattern-preview">
                <div className="pattern-bars" aria-hidden="true">
                  {traffic.factors.map((factor, index) => (
                    <i
                      key={index}
                      className={index === peakHour ? 'is-peak' : ''}
                      style={{ height: `${Math.max(8, factor * 100)}%` }}
                    />
                  ))}
                </div>
                <div className="pattern-copy">
                  <strong>{template.name}</strong>
                  <span>{template.description}</span>
                  <small>Peak at {formatHour(peakHour)} · {formatNumber(workload.peakRps)} req/s</small>
                </div>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="form-card" hover={false} delay={0.05}>
            <div className="form-section-head">
              <span className="form-step">02</span>
              <div>
                <h2>Control and data requirements</h2>
                <p>Two yes/no answers drive the service and deployment recommendation.</p>
              </div>
            </div>

            <div className="toggle-list">
              <ToggleCard
                checked={workload.osControl}
                onChange={(value) => updateWorkload({ osControl: value })}
                icon={Terminal}
                title="OS-level control requirement"
                description="Turn this on if you must patch, tune or install software on the operating system itself. It selects IaaS."
                tone="blue"
              />
              <ToggleCard
                checked={workload.campusData}
                onChange={(value) => updateWorkload({ campusData: value })}
                icon={Building2}
                title="Campus data requirement"
                description="Turn this on if data must stay on campus or under campus controls. It moves the deployment to Private or Hybrid."
                tone="violet"
              />
            </div>

            <div className="info-accordions">
              <InfoAccordion icon={Calculator} title="How instances are counted" defaultOpen>
                <p>
                  Each instance is sized at a <strong>{Math.round(RATE_CARD.targetUtilization * 100)}% target utilisation</strong>. Required instances =
                  <code> max(1, ceil(RPS ÷ (capacity × 0.70)))</code>. A Small VM has 100 req/s raw capacity, so 70 req/s effective.
                </p>
              </InfoAccordion>
              <InfoAccordion icon={Info} title="What changes the service recommendation?">
                <p>
                  OS control required → <strong>IaaS</strong>. No OS control and 1–25 users with peak ≤ 100 req/s → <strong>SaaS</strong>. Every other case → <strong>PaaS</strong>.
                </p>
              </InfoAccordion>
              <InfoAccordion icon={Info} title="What changes the deployment recommendation?">
                <p>
                  Campus data + OS control → <strong>Private Cloud</strong>. Campus data without OS control → <strong>Hybrid Cloud</strong>. No campus data → <strong>Public Cloud</strong>. Community Cloud is explained but not auto-selected because the form has no consortium-membership input.
                </p>
              </InfoAccordion>
              <InfoAccordion icon={Info} title="How are traffic templates used?">
                <p>
                  The template supplies 24 hourly factors. CloudWise multiplies each factor by your peak RPS to get the daily curve. The same curve repeats for all 30 days and drives both the monthly cost and the elasticity simulation.
                </p>
              </InfoAccordion>
            </div>

            <div className="form-actions">
              <span className="draft-note"><span className="live-dot" /> Draft saves automatically in this browser</span>
              <MagneticButton to="/recommendations" iconAfter={ArrowRight}>
                Continue to recommendation
              </MagneticButton>
            </div>
          </GlassCard>
        </form>

        {/* --------------------------------------------------------- Preview */}
        <aside className="estimator-preview" aria-label="Live infrastructure preview">
          <GlassCard className="preview-card" hover={false}>
            <div className="preview-head">
              <div>
                <span className="eyebrow">Simulated infrastructure</span>
                <h2>Live capacity preview</h2>
              </div>
              <Pill tone={estimating ? 'amber' : 'cyan'} icon={Box}>
                {estimating ? 'Updating…' : 'Live'}
              </Pill>
            </div>

            <div className="preview-canvas-wrap">
              <SceneBoundary
                fallback={<SceneFallback compact title="3D preview unavailable" />}
                compact
              >
                <Suspense fallback={<SceneLoader label="Building infrastructure preview" />}>
                  <WorkloadPreviewScene estimate={estimate} compact={isMobile} reduced={reduce} />
                </Suspense>
              </SceneBoundary>

              <div className="preview-overlay">
                <span className="preview-overlay-count">{previewRacks}</span>
                <span>
                  rack{previewRacks === 1 ? '' : 's'} lit at peak
                  {metrics.requiredInstancesPeak > 8 ? ` · first 8 of ${metrics.requiredInstancesPeak} shown` : ''}
                </span>
              </div>
            </div>

            <div className="preview-caption">
              <span><Cpu size={14} aria-hidden="true" /> {metrics.requiredInstancesPeak} Small VM{metrics.requiredInstancesPeak === 1 ? '' : 's'} required at peak</span>
              <span>Simulation only — no real provisioning</span>
            </div>
          </GlassCard>

          <div className="preview-metrics">
            <div className="preview-metric glass">
              <span><Sparkles size={14} aria-hidden="true" /> Recommendation</span>
              <strong>{rec.serviceModel} · {rec.deploymentModel}</strong>
            </div>
            <div className="preview-metric glass">
              <span><IndianRupee size={14} aria-hidden="true" /> Monthly estimate</span>
              <strong><AnimatedNumber value={metrics.monthlyCost} format={(value) => inr(value)} /></strong>
            </div>
            <div className="preview-metric glass">
              <span><Server size={14} aria-hidden="true" /> Peak requirement</span>
              <strong>{metrics.requiredInstancesPeak} <small>Small VMs</small></strong>
            </div>
            <div className="preview-metric glass">
              <span><Gauge size={14} aria-hidden="true" /> Elasticity savings</span>
              <strong>{inrCompact(metrics.elasticitySavingsMonthly)} <small>/mo</small></strong>
            </div>
          </div>

          <GlassCard className="preview-why" hover={false} delay={0.08}>
            <span className="eyebrow">Why this model</span>
            <p><strong>{rec.serviceModel}:</strong> {rec.serviceReason}</p>
            <p><strong>{rec.deploymentModel}:</strong> {rec.deploymentReason}</p>
            <Link to="/recommendations" className="text-link">
              See the full recommendation <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </GlassCard>

          <GlassCard className="preview-cost-strip" hover={false} delay={0.1}>
            <div className="preview-cost-head">
              <span className="eyebrow">Current monthly bill preview</span>
              <span className="preview-cost-total">{inr(metrics.monthlyCost)}</span>
            </div>
            <div className="cost-mini-bars">
              {estimate.costs.options.map((option) => (
                <div key={option.id} className={option.id === estimate.costs.recommendedOptionId ? 'is-recommended' : ''}>
                  <span>{option.shortName}</span>
                  <div><i style={{ width: `${Math.max(4, (option.total / Math.max(1, metrics.highestMonthlyTotal)) * 100)}%` }} /></div>
                  <strong>{inrCompact(option.total)}</strong>
                </div>
              ))}
            </div>
            <Link to="/cost-comparison" className="text-link">
              Open cost comparison <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </GlassCard>

          <div className="formula-note">
            <Database size={15} aria-hidden="true" />
            <span>Storage at ₹{RATE_CARD.ancillary.storagePerGbMonthInr}/GB-month and transfer at ₹{RATE_CARD.ancillary.dataTransferOutPerGbInr}/GB are added to every option.</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
