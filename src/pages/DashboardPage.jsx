import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bookmark,
  Cpu,
  Gauge,
  Globe2,
  IndianRupee,
  Layers,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
  Users,
} from 'lucide-react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext.jsx';
import {
  AnimatedNumber,
  ChartTooltip,
  GlassCard,
  MagneticButton,
  PageHeader,
  Pill,
} from '../components/ui.jsx';
import { SceneBoundary, SceneFallback, SceneLoader } from '../components/SceneBoundary.jsx';
import { useIsMobile, usePrefersReducedMotion } from '../lib/hooks.js';
import { formatNumber, inr, inrCompact, OPTION_COLORS, OPTION_SHORT } from '../lib/format.js';

const InfraScene = lazy(() => import('../three/InfraScene.jsx'));

const NEXT_MOVES = [
  {
    to: '/recommendations',
    icon: Sparkles,
    tone: 'blue',
    title: 'Inspect the recommendation',
    text: 'See which rules fired for your service and deployment models.',
  },
  {
    to: '/cost-comparison',
    icon: IndianRupee,
    tone: 'cyan',
    title: 'Compare every cost option',
    text: 'Break down compute, storage and transfer across five models.',
  },
  {
    to: '/elasticity',
    icon: Activity,
    tone: 'violet',
    title: 'Stress-test the 24-hour curve',
    text: 'Watch fixed versus elastic scaling, including the one-hour delay.',
  },
];

export default function DashboardPage() {
  const { estimate, estimating, engineSource, addToast } = useApp();
  const isMobile = useIsMobile();
  const prefersReduced = usePrefersReducedMotion();

  if (!estimate) {
    return (
      <div className="page-loader">
        <span className="scene-loader-ring" />
        <p>Loading your dashboard…</p>
      </div>
    );
  }

  const { recommendation: rec, metrics, costs, traffic, elasticity } = estimate;
  const options = costs.options;
  const recommendedOption = options.find((option) => option.id === costs.recommendedOptionId) || options[0];
  const simulation = elasticity.iaas;

  const chartData = traffic.hourly.map((point, index) => ({
    time: point.label.slice(0, 2),
    label: point.label,
    traffic: point.rps,
    required: simulation.required[index],
    active: simulation.actual[index],
  }));

  const costChartData = options.map((option) => ({
    name: OPTION_SHORT[option.id],
    fullName: option.name,
    total: option.total,
    fill: OPTION_COLORS[option.id],
    recommended: option.id === costs.recommendedOptionId,
  }));

  const billMix = [
    { name: 'Compute', value: recommendedOption.compute, color: '#3B82F6' },
    { name: 'Storage', value: recommendedOption.storage, color: '#22D3EE' },
    { name: 'Data transfer', value: recommendedOption.transfer, color: '#8B5CF6' },
  ].filter((slice) => slice.value > 0);

  const metricCards = [
    {
      key: 'service',
      label: 'Recommended service model',
      icon: Layers,
      tone: 'blue',
      text: rec.serviceModel,
      unit: '',
      note: rec.serviceName,
      foot: 'Rule-based',
      bigText: true,
    },
    {
      key: 'deployment',
      label: 'Recommended deployment model',
      icon: Globe2,
      tone: 'violet',
      text: rec.deploymentModel,
      unit: '',
      note: `Service choice: ${rec.serviceModel}`,
      foot: 'Campus-aware',
      bigText: true,
      compactText: true,
    },
    {
      key: 'cost',
      label: 'Monthly estimated cost',
      icon: IndianRupee,
      tone: 'cyan',
      value: metrics.monthlyCost,
      format: (value) => inr(value),
      note: `${metrics.recommendedOptionName} · 720-hour month`,
      foot: 'INR, incl. storage + transfer',
    },
    {
      key: 'instances',
      label: 'Required instances at peak',
      icon: Cpu,
      tone: 'blue',
      value: metrics.requiredInstancesPeak,
      format: (value) => formatNumber(Math.round(value)),
      unit: 'Small VMs',
      note: '70 req/s effective capacity each',
      foot: `On-demand plan: ${metrics.recommendedPlanPeakInstances} × ${metrics.recommendedPlanVmName} VM`,
    },
    {
      key: 'traffic',
      label: 'Peak traffic',
      icon: Activity,
      tone: 'cyan',
      value: metrics.peakRps,
      format: (value) => formatNumber(Math.round(value)),
      unit: 'req/s',
      note: `${traffic.templateName} pattern`,
      foot: `${formatNumber(estimate.workload.users)} users on the platform`,
    },
    {
      key: 'savings',
      label: 'Elasticity savings',
      icon: TrendingDown,
      tone: 'green',
      value: metrics.elasticitySavingsMonthly,
      format: (value) => inr(value),
      note: 'Compute only · fixed peak vs elastic',
      foot: `Ideal savings: ${inr(metrics.idealSavingsMonthly)}/mo`,
    },
    {
      key: 'sla',
      label: 'SLA breach hours',
      icon: metrics.slaBreachHours > 0 ? ShieldAlert : ShieldCheck,
      tone: metrics.slaBreachHours > 0 ? 'amber' : 'green',
      value: metrics.slaBreachHours,
      format: (value) => formatNumber(Math.round(value)),
      unit: '/ 24h',
      note: metrics.slaBreachHours > 0 ? 'Demand grows before new instances arrive' : 'No shortfall in the 24-hour model',
      foot: 'IaaS Small VM · one-hour scale-up delay',
    },
    {
      key: 'util',
      label: 'Target utilisation',
      icon: Gauge,
      tone: 'violet',
      value: 70,
      format: (value) => `${Math.round(value)}%`,
      note: 'Sizing rule: max(1, ceil(RPS ÷ 70))',
      foot: 'Applies to every capacity calculation',
    },
  ];

  const nextMoves = NEXT_MOVES.map((move) => ({
    ...move,
    onClick:
      move.to === '/recommendations'
        ? () => addToast('The full rule explanation is ready below.', 'info')
        : undefined,
  }));

  return (
    <div className="page dashboard-page">
      <PageHeader
        eyebrow="Command center"
        title="Your workload, decoded."
        description="One live view of the model choice, monthly bill and scaling risk for your current draft. Change any input and every card moves with it."
        actions={
          <>
            <MagneticButton to="/estimator" variant="secondary" icon={SlidersHorizontal}>
              Edit workload
            </MagneticButton>
            <MagneticButton to="/recommendations" icon={Sparkles} iconAfter={ArrowRight}>
              See the reasoning
            </MagneticButton>
          </>
        }
      />

      {/* Current draft strip */}
      <GlassCard className="model-strip" hover={false}>
        <div className="model-strip-main">
          <span className="model-strip-icon"><Sparkles size={17} aria-hidden="true" /></span>
          <div>
            <span className="eyebrow">Current draft · {estimate.workload.name}</span>
            <p>
              <strong>{rec.serviceModel}</strong> on <strong>{rec.deploymentModel}</strong>. {rec.serviceReason}
            </p>
          </div>
        </div>
        <div className="model-strip-tags">
          <Pill tone="blue">{rec.serviceModel}</Pill>
          <Pill tone="violet">{rec.deploymentModel}</Pill>
          <Pill tone={estimating ? 'amber' : engineSource === 'server' ? 'green' : 'slate'}>
            {estimating ? 'Recalculating…' : engineSource === 'server' ? 'API engine' : 'Local engine'}
          </Pill>
        </div>
      </GlassCard>

      {/* Metric cards */}
      <div className="metrics-grid">
        {metricCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <GlassCard key={card.key} className={`metric-card tone-${card.tone}`} delay={index * 0.035}>
              <div className="metric-top">
                <span className={`metric-icon tone-${card.tone}`}><Icon size={17} aria-hidden="true" /></span>
                <span className="metric-label">{card.label}</span>
              </div>
              <div className={`metric-value ${card.bigText ? 'is-text' : ''} ${card.compactText ? 'is-compact-text' : ''}`}>
                {card.bigText ? (
                  card.text
                ) : (
                  <>
                    <AnimatedNumber value={card.value} format={card.format} />
                    {card.unit && <span className="metric-unit">{card.unit}</span>}
                  </>
                )}
              </div>
              <p className="metric-note">{card.note}</p>
              <span className="metric-foot">{card.foot}</span>
            </GlassCard>
          );
        })}
      </div>

      {/* Charts row 1 */}
      <div className="dash-grid dash-grid-primary">
        <GlassCard className="chart-card" delay={0.05}>
          <div className="card-head">
            <div>
              <span className="eyebrow">24-hour demand</span>
              <h3>Traffic and instance coverage</h3>
              <p>Required instances come from the 70% target rule. The active line shows the one-hour scale-up delay.</p>
            </div>
            <div className="chart-legend">
              <span><i style={{ background: '#3B82F6' }} /> Traffic</span>
              <span><i style={{ background: '#22D3EE' }} /> Required</span>
              <span><i className="dash" style={{ background: '#8B5CF6' }} /> Active</span>
            </div>
          </div>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height={310}>
              <ComposedChart data={chartData} margin={{ top: 8, right: 2, left: -18, bottom: 0 }} accessibilityLayer>
                <defs>
                  <linearGradient id="dashTrafficFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.38} />
                    <stop offset="100%" stopColor="#3B82F6" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,.1)" vertical={false} />
                <XAxis dataKey="time" tick={{ fill: '#94A3B8', fontSize: 11 }} tickLine={false} axisLine={false} interval={2} />
                <YAxis
                  yAxisId="traffic"
                  orientation="right"
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={44}
                  tickFormatter={(value) => (value >= 1000 ? `${value / 1000}k` : value)}
                />
                <YAxis yAxisId="instances" tick={{ fill: '#64748B', fontSize: 11 }} tickLine={false} axisLine={false} width={36} allowDecimals={false} />
                <Tooltip
                  cursor={{ stroke: 'rgba(148,163,184,.22)', strokeWidth: 1 }}
                  content={
                    <ChartTooltip
                      formatter={(value, name) =>
                        String(name).includes('Traffic') ? `${formatNumber(value)} req/s` : `${formatNumber(value)} instances`
                      }
                    />
                  }
                />
                <Area
                  yAxisId="traffic"
                  type="monotone"
                  dataKey="traffic"
                  name="Traffic (req/s)"
                  stroke="#3B82F6"
                  strokeWidth={2.2}
                  fill="url(#dashTrafficFill)"
                  activeDot={{ r: 4, fill: '#93C5FD', stroke: '#0b1120', strokeWidth: 2 }}
                  animationDuration={900}
                />
                <Line
                  yAxisId="instances"
                  type="stepAfter"
                  dataKey="required"
                  name="Required instances"
                  stroke="#22D3EE"
                  strokeWidth={2}
                  dot={false}
                  animationDuration={900}
                />
                <Line
                  yAxisId="instances"
                  type="stepAfter"
                  dataKey="active"
                  name="Active instances (elastic)"
                  stroke="#8B5CF6"
                  strokeWidth={1.8}
                  strokeDasharray="5 4"
                  dot={false}
                  animationDuration={900}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="chart-card bill-card" delay={0.1}>
          <div className="card-head">
            <div>
              <span className="eyebrow">Cost anatomy</span>
              <h3>Inside the monthly bill</h3>
              <p>{recommendedOption.name} · all figures include storage and outbound transfer.</p>
            </div>
          </div>
          <div className="donut-wrap">
            <ResponsiveContainer width="100%" height={214}>
              <PieChart accessibilityLayer>
                <Pie
                  data={billMix}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={88}
                  paddingAngle={3}
                  stroke="none"
                  animationDuration={900}
                >
                  {billMix.map((slice) => (
                    <Cell key={slice.name} fill={slice.color} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip formatter={(value) => inr(value)} />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center">
              <span>per month</span>
              <strong>{inr(recommendedOption.total)}</strong>
            </div>
          </div>
          <div className="bill-legend">
            {billMix.map((slice) => (
              <div key={slice.name}>
                <span className="bill-legend-name"><i style={{ background: slice.color }} /> {slice.name}</span>
                <strong>{inr(slice.value)}</strong>
                <small>{Math.round((slice.value / Math.max(1, recommendedOption.total)) * 100)}% of bill</small>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* Charts row 2 */}
      <div className="dash-grid dash-grid-secondary">
        <GlassCard className="chart-card" delay={0.06}>
          <div className="card-head">
            <div>
              <span className="eyebrow">Five options</span>
              <h3>What each model would cost</h3>
              <p>Monthly total in INR for 30 days. The highlighted bar is the option that matches your recommended service model.</p>
            </div>
            <Pill tone="green">Lowest: {metrics.lowestOptionName} · {inrCompact(metrics.lowestMonthlyTotal)}</Pill>
          </div>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height={276}>
              <BarChart data={costChartData} margin={{ top: 14, right: 4, left: -14, bottom: 0 }} accessibilityLayer>
                <CartesianGrid stroke="rgba(148,163,184,.1)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={inrCompact} width={54} />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,.06)' }}
                  content={<ChartTooltip formatter={(value, name, entry) => inr(value)} />}
                />
                <Bar dataKey="total" name="Monthly total" radius={[9, 9, 3, 3]} animationDuration={950} maxBarSize={64}>
                  {costChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} fillOpacity={entry.recommended ? 1 : 0.62} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="chart-card elasticity-card" delay={0.1}>
          <div className="card-head">
            <div>
              <span className="eyebrow">Elasticity snapshot</span>
              <h3>Fixed capacity vs elastic scaling</h3>
              <p>IaaS Small VM simulation for the selected 24-hour pattern.</p>
            </div>
            <span className={`elasticity-ring ${metrics.slaBreachHours > 0 ? 'has-breach' : ''}`}>
              <strong>{metrics.slaBreachHours}</strong>
              <small>breach h</small>
            </span>
          </div>

          <div className="elasticity-rows">
            <div>
              <div className="elasticity-row-head"><span>Fixed at peak</span><strong>{inr(metrics.fixedMonthlyCompute)}<small>/mo compute</small></strong></div>
              <div className="elasticity-track"><i className="tone-slate" style={{ width: '100%' }} /></div>
              <small>{simulation.fixedInstances} instances running all 24 hours · {formatNumber(metrics.wastePct, 0)}% capacity waste</small>
            </div>
            <div>
              <div className="elasticity-row-head"><span>Elastic, with delay</span><strong>{inr(metrics.elasticMonthlyCompute)}<small>/mo compute</small></strong></div>
              <div className="elasticity-track">
                <i
                  className="tone-cyan"
                  style={{ width: `${Math.max(6, Math.min(100, (metrics.elasticMonthlyCompute / Math.max(1, metrics.fixedMonthlyCompute)) * 100))}%` }}
                />
              </div>
              <small>Actual active hours from the simulator · {metrics.slaBreachHours > 0 ? `${metrics.slaBreachHours} hour(s) below requirement` : 'meets requirement all day'}</small>
            </div>
            <div>
              <div className="elasticity-row-head"><span>Ideal elastic</span><strong>{inr(metrics.idealMonthlyCompute)}<small>/mo compute</small></strong></div>
              <div className="elasticity-track">
                <i
                  className="tone-violet"
                  style={{ width: `${Math.max(6, Math.min(100, (metrics.idealMonthlyCompute / Math.max(1, metrics.fixedMonthlyCompute)) * 100))}%` }}
                />
              </div>
              <small>Perfect one-hour reaction, with no SLA gaps.</small>
            </div>
          </div>

          <div className="savings-callout">
            <div>
              <span>Elasticity savings</span>
              <strong>{inr(metrics.elasticitySavingsMonthly)}<small>/month</small></strong>
            </div>
            <p>
              {metrics.slaBreachHours > 0
                ? `This saving includes ${metrics.slaBreachHours} breach hour(s). Without those gaps, ideal savings would be ${inr(metrics.idealSavingsMonthly)}.`
                : 'Every extra rupee saved comes from matching capacity to demand, with no SLA gap.'}
            </p>
          </div>

          <MagneticButton to="/elasticity" variant="secondary" size="sm" icon={Activity} iconAfter={ArrowRight}>
            Open the elasticity simulator
          </MagneticButton>
        </GlassCard>
      </div>

      {/* Architecture lens */}
      <GlassCard className="chart-card topology-card" delay={0.08}>
        <div className="card-head">
          <div>
            <span className="eyebrow">Architecture lens</span>
            <h3>Interactive 3D topology</h3>
            <p>Drag to orbit and click any node to inspect its live capacity, CPU, RAM, hourly cost share, active instances and network load — all read from your current estimate.</p>
          </div>
          <Pill tone="cyan">Live model</Pill>
        </div>
        <div className="infra-stage">
          <SceneBoundary
            fallback={
              <SceneFallback
                title="3D topology unavailable"
                text="WebGL is off on this device. Every node figure is also available in the cards, charts and tables on this page."
              />
            }
          >
            <Suspense fallback={<SceneLoader label="Building the architecture lens" />}>
              <InfraScene estimate={estimate} compact={isMobile} reduced={prefersReduced} />
            </Suspense>
          </SceneBoundary>
        </div>
      </GlassCard>

      {/* Next moves */}
      <div className="next-moves">
        {NEXT_MOVES.map((move, index) => {
          const Icon = move.icon;
          return (
            <GlassCard key={move.to} className={`next-move tone-${move.tone}`} delay={index * 0.06}>
              <Link to={move.to} className="next-move-link">
                <span className={`next-move-icon tone-${move.tone}`}><Icon size={18} aria-hidden="true" /></span>
                <div>
                  <strong>{move.title}</strong>
                  <p>{move.text}</p>
                </div>
                <ArrowRight size={17} aria-hidden="true" className="next-move-arrow" />
              </Link>
            </GlassCard>
          );
        })}
      </div>

      <div className="page-footnote">
        <Bookmark size={14} aria-hidden="true" />
        <span>Current draft: <strong>{estimate.workload.name}</strong>. Use “Save scenario” in the top bar to keep it in your library.</span>
        <Link to="/scenarios" className="text-link">Saved scenarios <ArrowRight size={14} aria-hidden="true" /></Link>
      </div>
    </div>
  );
}
