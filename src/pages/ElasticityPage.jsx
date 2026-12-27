import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  IndianRupee,
  Pause,
  Play,
  Server,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  TrendingDown,
  Zap,
} from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext.jsx';
import { AnimatedNumber, ChartTooltip, GlassCard, MagneticButton, PageHeader, Pill } from '../components/ui.jsx';
import { SceneBoundary, SceneFallback, SceneLoader } from '../components/SceneBoundary.jsx';
import { useIsMobile, usePrefersReducedMotion } from '../lib/hooks.js';
import { formatHour, formatNumber, formatPct, inr, inrCompact } from '../lib/format.js';

const ElasticityScene = lazy(() => import('../three/ElasticityScene.jsx'));

function KpiCard({ icon: Icon, label, value, note, tone = 'blue', textValue = false }) {
  return (
    <motion.div
      className={`elastic-kpi glass tone-${tone}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="elastic-kpi-top">
        <span className={`elastic-kpi-icon tone-${tone}`}><Icon size={16} aria-hidden="true" /></span>
        <span>{label}</span>
      </div>
      <strong className={textValue ? 'is-text' : ''}>{value}</strong>
      <small>{note}</small>
    </motion.div>
  );
}

export default function ElasticityPage() {
  const isMobile = useIsMobile();
  const prefersReduced = usePrefersReducedMotion();
  const reduce = useReducedMotion() || prefersReduced;
  const { estimate, addToast } = useApp();
  const [hour, setHour] = useState(11);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setInterval(() => {
      setHour((current) => (current + 1) % 24);
    }, 900);
    return () => window.clearInterval(timer);
  }, [playing]);

  const simRows = estimate?.elasticity?.iaas?.rows ?? [];
  const breachHours = useMemo(
    () => simRows.filter((item) => item.breach).map((item) => item.label),
    [simRows],
  );

  if (!estimate) {
    return (
      <div className="page-loader">
        <span className="scene-loader-ring" />
        <p>Loading the elasticity simulator…</p>
      </div>
    );
  }

  const sim = estimate.elasticity.iaas;
  const paas = estimate.elasticity.paas;
  const rows = sim.rows;
  const row = rows[hour] || rows[0];
  const { metrics, traffic } = estimate;
  const peakRps = Math.max(1, traffic.peakRps);

  const chartData = traffic.hourly.map((point, index) => ({
    time: point.label.slice(0, 2),
    label: point.label,
    rps: point.rps,
    required: sim.required[index],
    active: sim.actual[index],
    fixed: sim.fixedInstances,
  }));

  const selectHour = (next) => {
    setPlaying(false);
    setHour(((next % 24) + 24) % 24);
  };

  const handleBackdropClick = () => {
    // Reserved for future chart click interactions.
  };

  const statusTone = row.breach ? 'red' : 'green';
  const narrative = row.breach
    ? `At ${row.label}, demand needs ${row.required} instance${row.required === 1 ? '' : 's'} but only ${row.actual} are active. ${row.deficit} instance${row.deficit === 1 ? ' is' : 's are'} missing.${row.requestedNextHour > 0 ? ` ${row.requestedNextHour} new instance${row.requestedNextHour === 1 ? ' was' : 's were'} requested and arrive at ${formatHour(row.hour + 1)}.` : ''}`
    : row.requestedNextHour > 0
      ? `Capacity covers ${row.label}. ${row.requestedNextHour} new instance${row.requestedNextHour === 1 ? '' : 's'} requested at ${row.label} arrive at ${formatHour(row.hour + 1)}.`
      : `Capacity covers ${row.label}. ${row.actual} active instance${row.actual === 1 ? '' : 's'} serve ${formatNumber(row.rps)} req/s within the 70% target.`;

  const showBreachWarning = metrics.slaBreachHours > 0;

  return (
    <div className="page elasticity-page">
      <PageHeader
        eyebrow="Elasticity Simulator"
        title={<>Traffic changes. <span className="grad-soft">Your capacity should too.</span></>}
        description="A real 24-hour auto-scaling simulation for IaaS Small VMs. Move the timeline from hour 0 to hour 23 and watch active racks, cost and SLA status follow the rule engine — including the mandatory one-hour scale-up delay."
        actions={
          <>
            <MagneticButton to="/estimator" variant="secondary" icon={SlidersHorizontal}>
              Edit workload
            </MagneticButton>
            <MagneticButton to="/cost-comparison" iconAfter={ArrowRight}>
              Compare costs
            </MagneticButton>
          </>
        }
      />

      {/* Hour-specific KPIs */}
      <div className="elastic-kpis">
        <KpiCard icon={Clock} label="Selected hour" value={row.label} note={`${traffic.templateName} pattern`} tone="blue" textValue />
        <KpiCard icon={Activity} label="Traffic at this hour" value={`${formatNumber(row.rps)} req/s`} note={`${formatPct((row.rps / peakRps) * 100, 0)} of peak demand`} tone="cyan" />
        <KpiCard icon={Server} label="Required instances" value={row.required} note="Small VM · 70 req/s effective each" tone="blue" />
        <KpiCard
          icon={Zap}
          label="Active instances"
          value={row.actual}
          note={`Fixed plan would run ${sim.fixedInstances} all day`}
          tone={row.breach ? 'amber' : 'green'}
        />
        <KpiCard
          icon={IndianRupee}
          label="Elastic compute cost"
          value={`${inr(row.hourlyCost)}/h`}
          note={`Fixed plan: ${inr(row.fixedHourlyCost)}/h this hour`}
          tone="violet"
        />
        <KpiCard
          icon={row.breach ? ShieldAlert : ShieldCheck}
          label="SLA status"
          value={row.breach ? `Breach −${row.deficit}` : 'Within SLA'}
          note={row.breach ? `${row.deficit} instance${row.deficit === 1 ? '' : 's'} short at 70% target` : 'Enough active capacity for this hour'}
          tone={statusTone}
          textValue
        />
      </div>

      {/* 3D scene + timeline */}
      <GlassCard className="elastic-scene-card" hover={false}>
        <div className="elastic-canvas-wrap">
          <div className="scene-topline elastic-topline-left">
            <span className="scene-pill"><span className="live-dot" /> Live simulation</span>
            <span className="scene-topline-name">IaaS Small VM auto-scaling · {formatNumber(peakRps)} req/s peak</span>
          </div>

          <div className={`elastic-scene-status tone-${statusTone}`}>
            {row.breach ? <ShieldAlert size={15} aria-hidden="true" /> : <ShieldCheck size={15} aria-hidden="true" />}
            <span>{row.breach ? 'SLA breach at this hour' : 'SLA safe at this hour'}</span>
          </div>

          <SceneBoundary
            fallback={
              <SceneFallback
                title="3D rack view unavailable"
                text="WebGL is off on this device. The timeline, chart and hourly table below use the same simulation data."
              />
            }
          >
            <Suspense fallback={<SceneLoader label="Warming up the server floor" />}>
              <ElasticityScene estimate={estimate} hour={hour} compact={isMobile} reduced={reduce} />
            </Suspense>
          </SceneBoundary>

          <div className="elastic-scene-legend">
            <span><i className="lg-active" /> Active</span>
            <span><i className="lg-idle" /> Idle spare</span>
            <span><i className="lg-missing" /> Required, not active</span>
            <span><i className="lg-fixed" /> Dashed line = fixed plan</span>
          </div>

          {!isMobile && (
            <div className="scene-hint elastic-scene-hint">Drag to orbit · Scroll to zoom</div>
          )}

          {sim.fixedInstances > 12 && (
            <div className="elastic-cap-note">Showing first 12 racks of {sim.fixedInstances} peak instances</div>
          )}
        </div>

        {/* Timeline controls */}
        <div className="timeline-panel">
          <div className="timeline-top">
            <div className="timeline-hour">
              <span className="eyebrow">Hour under inspection</span>
              <strong>{row.label}</strong>
            </div>

            <div className="timeline-controls">
              <button type="button" className="icon-btn" onClick={() => setHour((value) => (value + 23) % 24)} aria-label="Previous hour">
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="timeline-play"
                onClick={() => setPlaying((value) => !value)}
                aria-label={playing ? 'Pause 24-hour simulation' : 'Play 24-hour simulation'}
              >
                {playing ? <Pause size={17} /> : <Play size={17} />}
                <span>{playing ? 'Pause' : 'Run 24 hours'}</span>
              </button>
              <button type="button" className="icon-btn" onClick={() => setHour((value) => (value + 1) % 24)} aria-label="Next hour">
                <ChevronRight size={18} />
              </button>
            </div>

            <div className="timeline-readout">
              <span>Active <strong>{row.actual}</strong> / Required <strong>{row.required}</strong></span>
              <span className={`timeline-sla ${row.breach ? 'is-breach' : ''}`}>{row.breach ? 'Breach' : 'SLA OK'}</span>
            </div>
          </div>

          <div className="timeline-slider-wrap">
            <input
              type="range"
              min="0"
              max="23"
              step="1"
              value={hour}
              onChange={(event) => selectHour(Number(event.target.value))}
              style={{ '--pct': `${(hour / 23) * 100}%` }}
              aria-label="Hour of day"
              aria-valuetext={`${row.label}, ${row.actual} active instances, ${row.required} required`}
            />
            <div className="timeline-ticks" aria-hidden="true">
              {[0, 3, 6, 9, 12, 15, 18, 21, 23].map((tick) => (
                <button
                  key={tick}
                  type="button"
                  tabIndex={-1}
                  className={tick === hour ? 'is-current' : ''}
                  style={{ left: `${(tick / 23) * 100}%` }}
                  onClick={() => selectHour(tick)}
                >
                  {formatHour(tick)}
                </button>
              ))}
            </div>
          </div>

          <div className={`elastic-narrative ${row.breach ? 'is-breach' : ''}`} aria-live="polite">
            {row.breach ? <AlertTriangle size={17} aria-hidden="true" /> : row.requestedNextHour > 0 ? <Clock size={17} aria-hidden="true" /> : <CheckCircle2 size={17} aria-hidden="true" />}
            <p>{narrative}</p>
          </div>
        </div>
      </GlassCard>

      {/* Money saved */}
      <div className="elastic-money">
        <GlassCard className="money-card" delay={0.02}>
          <span className="money-icon tone-slate"><Server size={17} aria-hidden="true" /></span>
          <div>
            <span>Fixed at peak</span>
            <strong><AnimatedNumber value={sim.fixedMonthlyCost} format={(value) => inr(value)} /><small>/mo compute</small></strong>
            <p>{sim.fixedInstances} instances × 720 hours × ₹{sim.hourlyInr}/hour. {formatPct(sim.wastePct, 0)} of capacity is wasted.</p>
          </div>
        </GlassCard>
        <GlassCard className="money-card" delay={0.05}>
          <span className="money-icon tone-cyan"><Activity size={17} aria-hidden="true" /></span>
          <div>
            <span>Elastic, with the one-hour delay</span>
            <strong><AnimatedNumber value={sim.elasticMonthlyCost} format={(value) => inr(value)} /><small>/mo compute</small></strong>
            <p>{sim.breachHours.length} breach hour(s) in the 24-hour curve · ideal monthly compute is {inr(sim.idealMonthlyCost)}.</p>
          </div>
        </GlassCard>
        <GlassCard className="money-card is-highlight" delay={0.08}>
          <span className="money-icon tone-green"><TrendingDown size={17} aria-hidden="true" /></span>
          <div>
            <span>Money saved through scaling</span>
            <strong><AnimatedNumber value={sim.delayedSavingsMonthly} format={(value) => inr(value)} /><small>/mo compute</small></strong>
            <p>
              {showBreachWarning
                ? `Includes ${sim.slaBreachHours} breach hour(s). Without those gaps, ideal savings would be ${inr(sim.idealSavingsMonthly)}.`
                : `All of this saving comes with no SLA gap. Ideal savings are ${inr(sim.idealSavingsMonthly)}.`}
            </p>
          </div>
        </GlassCard>
      </div>

      {/* Chart */}
      <GlassCard className="chart-card elastic-chart-card" delay={0.03}>
        <div className="card-head">
          <div>
            <span className="eyebrow">24-hour view</span>
            <h3>Required, fixed and active capacity</h3>
            <p>Bars show traffic on the right axis. Lines show instance counts on the left axis. Amber bars mark hours where active instances are below the 70% requirement.</p>
          </div>
          <div className="chart-legend elastic-legend">
            <span><i style={{ background: '#3B82F6' }} /> Traffic</span>
            <span><i style={{ background: '#22D3EE' }} /> Required</span>
            <span><i className="dash" style={{ background: '#A78BFA' }} /> Active</span>
            <span><i className="dash" style={{ background: '#64748B' }} /> Fixed</span>
            <span><i style={{ background: '#FB923C' }} /> Breach hour</span>
          </div>
        </div>

        <div className="chart-wrap" onClick={handleBackdropClick}>
          <ResponsiveContainer width="100%" height={360}>
            <ComposedChart data={chartData} margin={{ top: 10, right: 0, left: -16, bottom: 0 }} accessibilityLayer>
              <CartesianGrid stroke="rgba(148,163,184,.1)" vertical={false} />
              <XAxis dataKey="time" tick={{ fill: '#94A3B8', fontSize: 11 }} tickLine={false} axisLine={false} interval={1} />
              <YAxis yAxisId="instances" tick={{ fill: '#64748B', fontSize: 11 }} tickLine={false} axisLine={false} width={36} allowDecimals={false} />
              <YAxis
                yAxisId="traffic"
                orientation="right"
                tick={{ fill: '#64748B', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={46}
                tickFormatter={(value) => (value >= 1000 ? `${(value / 1000).toFixed(1)}k` : value)}
              />
              <Tooltip
                cursor={{ stroke: 'rgba(148,163,184,.24)', strokeWidth: 1 }}
                content={
                  <ChartTooltip
                    formatter={(value, name) =>
                      String(name).includes('Traffic') ? `${formatNumber(value)} req/s` : `${formatNumber(value)} instances`
                    }
                  />
                }
                labelFormatter={(label) => `Hour ${label}:00`}
              />
              <Bar yAxisId="traffic" dataKey="rps" name="Traffic (req/s)" radius={[4, 4, 0, 0]} maxBarSize={16} animationDuration={280}>
                {chartData.map((entry, index) => (
                  <Cell
                    key={entry.time}
                    fill={rows[index].breach ? '#FB923C' : '#3B82F6'}
                    fillOpacity={index === hour ? 0.98 : rows[index].breach ? 0.82 : 0.42}
                  />
                ))}
              </Bar>
              <Line yAxisId="instances" type="stepAfter" dataKey="fixed" name="Fixed plan at peak" stroke="#64748B" strokeWidth={1.6} strokeDasharray="3 5" dot={false} animationDuration={280} />
              <Line yAxisId="instances" type="stepAfter" dataKey="required" name="Required instances" stroke="#22D3EE" strokeWidth={2.2} dot={false} animationDuration={280} />
              <Line yAxisId="instances" type="stepAfter" dataKey="active" name="Active instances (elastic)" stroke="#A78BFA" strokeWidth={2.2} strokeDasharray="6 4" dot={false} animationDuration={280} />
              <ReferenceLine yAxisId="instances" x={row.label.slice(0, 2)} stroke="#F8FAFC" strokeOpacity={0.5} strokeDasharray="3 3" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="elastic-breach-summary">
          <AlertTriangle size={15} aria-hidden="true" />
          <span>
            {breachHours.length > 0
              ? <>Breach hours: <strong>{breachHours.join(', ')}</strong>. Every demand increase after midnight waits one hour for new capacity.</>
              : <>No SLA breach hours in this curve. Every demand increase is covered by capacity that was already active.</>}
          </span>
        </div>
      </GlassCard>

      {/* Hourly table */}
      <GlassCard className="table-card" delay={0.05}>
        <div className="card-head">
          <div>
            <span className="eyebrow">Full audit trail</span>
            <h3>Hourly calculation table</h3>
            <p>Every value below is a simulation output, not a drawing. Click a row to jump the 3D scene and timeline to that hour.</p>
          </div>
          <Pill tone="slate">24 rows · IaaS Small VM · ₹{sim.hourlyInr}/hour</Pill>
        </div>

        <div className="table-scroll">
          <table className="data-table elastic-table">
            <caption className="sr-only">Hourly elasticity simulation table with traffic, required, active and fixed instances, scale requests, cost and SLA status.</caption>
            <thead>
              <tr>
                <th scope="col">Hour</th>
                <th scope="col">Traffic (req/s)</th>
                <th scope="col">Required</th>
                <th scope="col">Active (elastic)</th>
                <th scope="col">Fixed plan</th>
                <th scope="col">Scale-up requested</th>
                <th scope="col">Elastic cost / h</th>
                <th scope="col">SLA status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr
                  key={item.hour}
                  className={`${item.hour === hour ? 'is-selected' : ''} ${item.breach ? 'is-breach' : ''}`}
                  onClick={() => selectHour(item.hour)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      selectHour(item.hour);
                    }
                  }}
                  tabIndex={0}
                  aria-label={`Hour ${item.label}: ${item.actual} active of ${item.required} required, ${item.breach ? 'SLA breach' : 'within SLA'}`}
                >
                  <td>
                    <strong>{item.label}</strong>
                    {item.hour === hour && <span className="row-now">viewing</span>}
                  </td>
                  <td>{formatNumber(item.rps)}</td>
                  <td>{item.required}</td>
                  <td><strong>{item.actual}</strong></td>
                  <td>{item.fixed}</td>
                  <td>{item.requestedNextHour > 0 ? <span className="scale-request">+{item.requestedNextHour} → {formatHour(item.hour + 1)}</span> : '—'}</td>
                  <td>{inr(item.hourlyCost)}</td>
                  <td>
                    {item.breach ? (
                      <span className="status-badge breach">Breach −{item.deficit}</span>
                    ) : (
                      <span className="status-badge ok">Within SLA</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* Explanation */}
      <div className="elastic-explain-grid">
        <GlassCard className="explain-card" delay={0.03}>
          <span className="eyebrow">The one-hour delay</span>
          <h3>Why a breach can happen</h3>
          <ol className="delay-steps">
            <li><strong>Start at midnight.</strong> At hour 0, active instances equal the midnight requirement, so there is no breach at the start.</li>
            <li><strong>Scale down immediately.</strong> When traffic falls, extra instances switch off in the same hour.</li>
            <li><strong>Scale up arrives later.</strong> When hour h needs more instances, CloudWise requests them at hour h. They become active at hour h + 1.</li>
            <li><strong>IaaS can request several.</strong> A jump of three instances can be requested in one step; PaaS can request at most one new instance per hour.</li>
            <li><strong>A breach hour is honest.</strong> If active instances are fewer than required at 70% target utilisation, the hour counts as an SLA breach.</li>
          </ol>
          <div className="delay-formula">
            <code>required[h] = max(1, ceil(RPS[h] ÷ 70))</code>
            <code>active[h + 1] = active[h] + requested[h] − scaledDown[h]</code>
          </div>
        </GlassCard>

        <GlassCard className="explain-card" delay={0.06}>
          <span className="eyebrow">Read the result correctly</span>
          <h3>Savings, waste and the PaaS alternative</h3>
          <div className="elastic-facts">
            <div><span>Capacity waste in fixed plan</span><strong>{formatPct(sim.wastePct, 1)}</strong></div>
            <div><span>Peak required instances</span><strong>{sim.peakRequired} Small VMs</strong></div>
            <div><span>Ideal monthly compute (no delay)</span><strong>{inr(sim.idealMonthlyCost)}</strong></div>
            <div><span>Realised monthly compute (with delay)</span><strong>{inr(sim.elasticMonthlyCost)}</strong></div>
            <div><span>Monthly saving vs fixed plan</span><strong className="positive">−{inr(sim.delayedSavingsMonthly)}</strong></div>
            <div><span>PaaS alternative breaches</span><strong>{paas.slaBreachHours} hour(s)</strong></div>
          </div>
          <p className="explain-note">
            The elastic bill is lower than the ideal bill when a breach occurs, because the service is under-provisioned for a short time. CloudWise shows both numbers so the saving is never mistaken for free money.
          </p>
          <p className="explain-note">
            The PaaS simulation uses the same traffic curve, ₹{paas.hourlyInr}/hour and 150 req/s raw capacity, but limits scale-up to one new instance per hour ({inrCompact(paas.elasticMonthlyCost)} actual compute vs {inrCompact(sim.elasticMonthlyCost)} for IaaS).
          </p>
          <button type="button" className="text-link as-button" onClick={() => addToast('Tip: open How We Decide for every formula and assumption.', 'info')}>
            Need the full rulebook? Open “How We Decide”. <ArrowRight size={15} aria-hidden="true" />
          </button>
        </GlassCard>
      </div>
    </div>
  );
}
