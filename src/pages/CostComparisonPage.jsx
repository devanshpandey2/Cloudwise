import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import {
  AppWindow,
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  Info,
  Layers,
  PieChart as PieChartIcon,
  Scale,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext.jsx';
import { AnimatedNumber, ChartTooltip, GlassCard, MagneticButton, PageHeader, Pill } from '../components/ui.jsx';
import { SceneBoundary, SceneLoader } from '../components/SceneBoundary.jsx';
import { useIsMobile, usePrefersReducedMotion } from '../lib/hooks.js';
import { formatNumber, formatPct, inr, inrCompact, OPTION_COLORS, OPTION_SHORT } from '../lib/format.js';

const DataCenterBackdrop = lazy(() => import('../three/DataCenterBackdrop.jsx'));

const EASE = [0.22, 1, 0.36, 1];
const OPTION_ICONS = {
  'ondemand-iaas': Server,
  'reserved-iaas': ShieldCheck,
  paas: Layers,
  saas: AppWindow,
  onpremise: Building2,
};
const OPTION_TONES = {
  'ondemand-iaas': 'blue',
  'reserved-iaas': 'cyan',
  paas: 'violet',
  saas: 'sky',
  onpremise: 'amber',
};

function OptionExtra({ option }) {
  if (option.id === 'onpremise') {
    return (
      <div className="cost-extra">
        <span>One-time capex</span>
        <strong>{inr(option.capexUpfront)}</strong>
        <small>{option.servers} × Large-class server{option.servers > 1 ? 's' : ''} · amortised over 36 months</small>
      </div>
    );
  }
  if (option.id === 'saas') {
    return (
      <div className="cost-extra">
        <span>Per-user rate</span>
        <strong>{inr(option.perUserInr)}<small> / user / month</small></strong>
        <small>Unlimited capacity on the {option.shortName} plan</small>
      </div>
    );
  }
  if (option.id === 'reserved-iaas') {
    return (
      <div className="cost-extra">
        <span>Reserved plan</span>
        <strong>{option.reservedInstances} × {option.vm.name}<small> VM</small></strong>
        <small>Billed for all 720 hours at 60% of the on-demand rate</small>
      </div>
    );
  }
  if (option.id === 'paas') {
    return (
      <div className="cost-extra">
        <span>Platform rate</span>
        <strong>{inr(option.hourlyInr)}<small> / instance / hour</small></strong>
        <small>{option.capacityRps} req/s raw · {Math.round(option.capacityRps * 0.7)} req/s at 70% target use</small>
      </div>
    );
  }
  return (
    <div className="cost-extra">
      <span>Cheapest single VM</span>
      <strong>{option.vm.name}<small> · {inr(option.vm.hourlyInr)}/h</small></strong>
      <small>{option.vm.vcpu} vCPU · {option.vm.ramGb} GB RAM · {option.capacityRps} req/s raw</small>
    </div>
  );
}

export default function CostComparisonPage() {
  const isMobile = useIsMobile();
  const prefersReduced = usePrefersReducedMotion();
  const reduce = useReducedMotion() || prefersReduced;
  const { estimate, workload } = useApp();
  const heroRef = useRef(null);
  const heroNear = useInView(heroRef, { margin: '140px 0px 140px 0px' });
  const [breakdownId, setBreakdownId] = useState(null);
  const options = estimate?.costs?.options ?? [];
  const cheapestCloud = useMemo(
    () =>
      options.length
        ? options
            .filter((option) => option.id !== 'onpremise')
            .reduce((best, option) => (option.total < best.total ? option : best))
        : null,
    [options],
  );

  if (!estimate) {
    return (
      <div className="page-loader">
        <span className="scene-loader-ring" />
        <p>Preparing the cost comparison…</p>
      </div>
    );
  }

  const { costs, metrics, recommendation: rec, mixed, breakEven, elasticity } = estimate;
  const recommendedId = costs.recommendedOptionId;
  const lowestId = costs.lowestOptionId;
  const onDemand = options.find((option) => option.id === 'ondemand-iaas');
  const selectedBreakdownId = breakdownId || recommendedId;
  const breakdownOption = options.find((option) => option.id === selectedBreakdownId) || options[0];

  const chartData = options.map((option) => ({
    name: OPTION_SHORT[option.id],
    fullName: option.name,
    total: option.total,
    fill: OPTION_COLORS[option.id],
    recommended: option.id === recommendedId,
  }));

  const breakdownData = [
    { name: 'Compute', value: breakdownOption.compute, color: '#3B82F6' },
    { name: 'Storage', value: breakdownOption.storage, color: '#22D3EE' },
    { name: 'Data transfer', value: breakdownOption.transfer, color: '#8B5CF6' },
  ].filter((slice) => slice.value > 0);

  const breakEvenData = breakEven.series.map((point) => ({
    month: point.month,
    onprem: point.onPremCumulative,
    cloud: point.cloudCumulative,
  }));

  const lowestSaving = onDemand.total - Math.min(...options.map((option) => option.total));

  return (
    <div className="page cost-page">
      <section className="cost-hero" ref={heroRef}>
        <div className="cost-atmosphere" aria-hidden="true">
          <SceneBoundary fallback={<div className="cost-atmosphere-fallback" />}>
            <Suspense fallback={<SceneLoader label="Opening the data centre" />}>
              <DataCenterBackdrop compact={isMobile} reduced={reduce} active={heroNear} />
            </Suspense>
          </SceneBoundary>
        </div>
        <div className="cost-hero-shade" aria-hidden="true" />
        <div className="cost-hero-content">
          <PageHeader
            eyebrow="Cost Comparison"
            title={<>Every option. <span className="grad-soft">One honest bill.</span></>}
            description="Five ways to run the same workload, priced with the fictional ABES Cloud rate card. Compute, storage and outbound transfer are shown separately, for a full 30-day month."
            actions={
              <>
                <MagneticButton to="/estimator" variant="secondary" icon={SlidersHorizontal}>
                  Edit workload
                </MagneticButton>
                <MagneticButton to="/elasticity" iconAfter={ArrowRight}>
                  Test elasticity
                </MagneticButton>
              </>
            }
          />
          <div className="cost-quickfacts">
            <span><CheckCircle2 size={14} aria-hidden="true" /> 720-hour month</span>
            <span><CheckCircle2 size={14} aria-hidden="true" /> 70% target utilisation</span>
            <span><CheckCircle2 size={14} aria-hidden="true" /> 40% reserved discount</span>
            <span><CheckCircle2 size={14} aria-hidden="true" /> Storage + transfer in every option</span>
            <span><CheckCircle2 size={14} aria-hidden="true" /> INR · fictional ABES Cloud rates</span>
          </div>
        </div>
      </section>

      <div className="cost-cards">
        {options.map((option, index) => {
          const Icon = OPTION_ICONS[option.id] || Server;
          const tone = OPTION_TONES[option.id] || 'blue';
          const isRecommended = option.id === recommendedId;
          const isLowest = option.id === lowestId;
          const saving = onDemand.total - option.total;
          const savingPct = onDemand.total > 0 ? (saving / onDemand.total) * 100 : 0;

          return (
            <motion.article
              key={option.id}
              className={`cost-card glass tone-${tone} ${isRecommended ? 'is-recommended' : ''} ${isLowest ? 'is-lowest' : ''}`}
              initial={reduce ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08 + index * 0.07, ease: EASE }}
            >
              {isRecommended && <span className="selected-glow" aria-hidden="true" />}
              <div className="cost-card-top">
                <span className={`cost-icon tone-${tone}`}><Icon size={19} aria-hidden="true" /></span>
                <div className="cost-badges">
                  {isRecommended && <Pill tone="cyan" icon={Sparkles}>Recommended</Pill>}
                  {isLowest && <Pill tone="green">Lowest total</Pill>}
                </div>
              </div>

              <h3>{option.name}</h3>
              <p className="cost-tagline">{option.tagline}</p>

              <div className="cost-total">
                <span>per month</span>
                <strong><AnimatedNumber value={option.total} format={(value) => inr(value)} /></strong>
              </div>

              <div className="cost-breakdown">
                <div>
                  <span>Compute</span>
                  <div><i style={{ width: `${Math.max(2, (option.compute / option.total) * 100)}%`, background: '#3B82F6' }} /></div>
                  <strong>{inr(option.compute)}</strong>
                </div>
                <div>
                  <span>Storage</span>
                  <div><i style={{ width: `${Math.max(2, (option.storage / option.total) * 100)}%`, background: '#22D3EE' }} /></div>
                  <strong>{inr(option.storage)}</strong>
                </div>
                <div>
                  <span>Transfer</span>
                  <div><i style={{ width: `${Math.max(2, (option.transfer / option.total) * 100)}%`, background: '#8B5CF6' }} /></div>
                  <strong>{inr(option.transfer)}</strong>
                </div>
              </div>

              <OptionExtra option={option} />
              {option.id === 'saas' && (
                <small className="cost-users-note">Priced for {formatNumber(workload.users)} users.</small>
              )}

              {saving > 0.5 && option.id !== 'ondemand-iaas' && (
                <span className="saving-pill"><TrendingDown size={13} aria-hidden="true" /> Saves {formatPct(savingPct, 0)} vs on-demand</span>
              )}

              <p className="cost-note">{option.notes[0]}</p>
              {isRecommended && (
                <div className="cost-rec-note">
                  <Sparkles size={14} aria-hidden="true" />
                  <span>Matches your {rec.serviceModel} recommendation</span>
                </div>
              )}
            </motion.article>
          );
        })}
      </div>

      <div className="cost-insights">
        <GlassCard className="cost-insight" delay={0.02}>
          <span className="cost-insight-icon tone-cyan"><Sparkles size={17} aria-hidden="true" /></span>
          <div>
            <span className="eyebrow">For your recommendation</span>
            <strong>{rec.monthlyOptionName} · {inr(metrics.monthlyCost)}</strong>
            <p>{rec.serviceModel} on {rec.deploymentModel} maps to {rec.monthlyOptionName}. Deployment choice does not add a separate line in this rate card.</p>
          </div>
        </GlassCard>
        <GlassCard className="cost-insight" delay={0.06}>
          <span className="cost-insight-icon tone-green"><TrendingDown size={17} aria-hidden="true" /></span>
          <div>
            <span className="eyebrow">Lowest monthly total</span>
            <strong>{metrics.lowestOptionName} · {inr(metrics.lowestMonthlyTotal)}</strong>
            <p>That is {inr(lowestSaving)} less than on-demand IaaS each month, before considering lock-in or operational trade-offs.</p>
          </div>
        </GlassCard>
        <GlassCard className="cost-insight" delay={0.1}>
          <span className="cost-insight-icon tone-violet"><Scale size={17} aria-hidden="true" /></span>
          <div>
            <span className="eyebrow">Mixed reserved + on-demand</span>
            <strong>{inr(mixed.monthlyTotal)}<small> / month</small></strong>
            <p>
              {mixed.reservedInstances > 0
                ? `Reserve ${mixed.reservedInstances} × ${mixed.vm.name}, add on-demand for peaks. Saves ${inr(mixed.savingVsOnDemand)} vs pure on-demand.`
                : 'The optimiser found pure on-demand cheapest for this shape. No reservation improves the bill.'}
            </p>
          </div>
        </GlassCard>
      </div>

      <div className="cost-chart-grid">
        <GlassCard className="chart-card" delay={0.04}>
          <div className="card-head">
            <div>
              <span className="eyebrow">Monthly totals</span>
              <h3>Five options, side by side</h3>
              <p>Total cost for a 30-day month, including storage and outbound transfer.</p>
            </div>
            <span className="chart-card-icon"><BarChart3 size={18} aria-hidden="true" /></span>
          </div>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height={310}>
              <BarChart data={chartData} margin={{ top: 16, right: 6, left: -4, bottom: 0 }} accessibilityLayer>
                <CartesianGrid stroke="rgba(148,163,184,.1)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 11 }} tickLine={false} axisLine={false} width={62} tickFormatter={inrCompact} />
                <Tooltip cursor={{ fill: 'rgba(148,163,184,.06)' }} content={<ChartTooltip formatter={(value) => inr(value)} />} />
                <Bar dataKey="total" name="Monthly total" radius={[10, 10, 3, 3]} animationDuration={1100} maxBarSize={78}>
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={entry.fill}
                      fillOpacity={entry.recommended ? 1 : 0.62}
                      stroke={entry.recommended ? '#a5f3fc' : 'transparent'}
                      strokeWidth={entry.recommended ? 1 : 0}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="cost-chart-foot">
            <span><i style={{ background: '#3B82F6' }} /> Brighter bar = option that matches your recommended service model</span>
            <span>Exact values are in the cards above.</span>
          </div>
        </GlassCard>

        <GlassCard className="chart-card donut-card" delay={0.08}>
          <div className="card-head">
            <div>
              <span className="eyebrow">Cost anatomy</span>
              <h3>Where the money goes</h3>
              <p>Choose an option to inspect its compute, storage and transfer split.</p>
            </div>
            <span className="chart-card-icon"><PieChartIcon size={18} aria-hidden="true" /></span>
          </div>

          <div className="donut-tabs" role="tablist" aria-label="Choose a cost option">
            {options.map((option) => (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={option.id === selectedBreakdownId}
                className={option.id === selectedBreakdownId ? 'is-active' : ''}
                onClick={() => setBreakdownId(option.id)}
              >
                {OPTION_SHORT[option.id]}
              </button>
            ))}
          </div>

          <div className="donut-wrap cost-donut-wrap">
            <ResponsiveContainer width="100%" height={228}>
              <PieChart accessibilityLayer>
                <Pie
                  data={breakdownData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={66}
                  outerRadius={94}
                  paddingAngle={3}
                  stroke="none"
                  animationDuration={700}
                >
                  {breakdownData.map((slice) => (
                    <Cell key={slice.name} fill={slice.color} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip formatter={(value) => inr(value)} />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center">
              <span>{breakdownOption.shortName}</span>
              <strong>{inr(breakdownOption.total)}</strong>
            </div>
          </div>

          <div className="bill-legend">
            {breakdownData.map((slice) => (
              <div key={slice.name}>
                <span className="bill-legend-name"><i style={{ background: slice.color }} /> {slice.name}</span>
                <strong>{inr(slice.value)}</strong>
                <small>{formatPct((slice.value / Math.max(1, breakdownOption.total)) * 100, 0)} of bill</small>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      <div className="cost-bottom-grid">
        <GlassCard className="chart-card breakeven-card" delay={0.05}>
          <div className="card-head">
            <div>
              <span className="eyebrow">Cash view · 60 months</span>
              <h3>When does on-premise pay back?</h3>
              <p>Cumulative cash spend: on-premise capex + monthly upkeep versus the cheapest cloud option.</p>
            </div>
            <Pill tone={breakEven.within60Months ? 'green' : 'amber'}>
              {breakEven.within60Months ? `Break-even · month ${breakEven.month}` : 'No break-even within 60 months'}
            </Pill>
          </div>

          <div className="breakeven-layout">
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={breakEvenData} margin={{ top: 8, right: 8, left: -6, bottom: 0 }} accessibilityLayer>
                  <defs>
                    <linearGradient id="costCloudFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22D3EE" stopOpacity={0.26} />
                      <stop offset="100%" stopColor="#22D3EE" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="costOnPremFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#F59E0B" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="#F59E0B" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(148,163,184,.1)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#94A3B8', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(value) => `M${value}`} minTickGap={22} />
                  <YAxis tick={{ fill: '#64748B', fontSize: 11 }} tickLine={false} axisLine={false} width={62} tickFormatter={inrCompact} />
                  <Tooltip
                    cursor={{ stroke: 'rgba(148,163,184,.22)' }}
                    content={<ChartTooltip formatter={(value) => inr(value)} />}
                    labelFormatter={(value) => `Month ${value}`}
                  />
                  {breakEven.within60Months && (
                    <ReferenceLine x={breakEven.month} stroke="#34D399" strokeDasharray="4 4" label={{ value: `Month ${breakEven.month}`, fill: '#34D399', fontSize: 11, position: 'insideTopRight' }} />
                  )}
                  <Area type="monotone" dataKey="onprem" name="On-premise cash" stroke="#F59E0B" strokeWidth={2.1} fill="url(#costOnPremFill)" dot={false} animationDuration={1000} />
                  <Area type="monotone" dataKey="cloud" name={`Cheapest cloud (${cheapestCloud.shortName})`} stroke="#22D3EE" strokeWidth={2.1} fill="url(#costCloudFill)" dot={false} animationDuration={1000} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="breakeven-copy">
              <div className="breakeven-legend">
                <span><i style={{ background: '#F59E0B' }} /> On-premise cash</span>
                <span><i style={{ background: '#22D3EE' }} /> {cheapestCloud.name}</span>
              </div>
              {breakEven.within60Months ? (
                <p>Cloud cash spend catches on-premise cash spend in <strong>month {breakEven.month}</strong> ({breakEven.years} years). Before that point, the on-premise capex is still being recovered.</p>
              ) : (
                <p>At month 60, on-premise cumulative cash is <strong>{inr(breakEven.month60.onPremCumulative)}</strong>, while {cheapestCloud.name} is <strong>{inr(breakEven.month60.cloudCumulative)}</strong>. The on-premise capex does not pay back inside the 60-month window.</p>
              )}
              <div className="breakeven-facts">
                <div><span>On-premise capex</span><strong>{inr(breakEven.onPremCapex)}</strong></div>
                <div><span>On-premise cash / month</span><strong>{inr(breakEven.onPremCashMonthly)}</strong></div>
                <div><span>Cheapest cloud / month</span><strong>{inr(breakEven.cloudMonthly)}</strong></div>
              </div>
              <small>Replacement hardware, tax, SLA credits and price changes are excluded, as required by the model.</small>
            </div>
          </div>
        </GlassCard>

        <GlassCard className="assumption-card" delay={0.09}>
          <span className="assumption-icon"><Info size={18} aria-hidden="true" /></span>
          <span className="eyebrow">Read before you decide</span>
          <h3>What this comparison does not include</h3>
          <ul className="assumption-list">
            <li>Deployment choice (Public, Private, Hybrid) does not add a separate cost line in the ABES Cloud rate card.</li>
            <li>Reserved IaaS is cheapest only when the workload stays near its peak. Spiky workloads can pay for idle reserved hours.</li>
            <li>SaaS includes storage and transfer here because every option carries the same ancillary rates.</li>
            <li>On-premise uses amortised monthly cost in the card, but full capex in the break-even cash view.</li>
            <li>Elasticity savings are compute-only. At {formatNumber(elasticity.iaas.slaBreachHours)} breach hour(s), some saving reflects underservice.</li>
          </ul>
          <MagneticButton to="/how-we-decide" variant="secondary" size="sm" icon={Scale} iconAfter={ArrowRight}>
            Read every formula
          </MagneticButton>
        </GlassCard>
      </div>
    </div>
  );
}
