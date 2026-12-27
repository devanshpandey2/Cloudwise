import { useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Check,
  FolderOpen,
  GitCompareArrows,
  Plus,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext.jsx';
import {
  ChartTooltip,
  EmptyState,
  GlassCard,
  MagneticButton,
  PageHeader,
  Pill,
  SkeletonBlock,
} from '../components/ui.jsx';
import { formatNumber, inr, inrCompact, OPTION_COLORS, OPTION_SHORT } from '../lib/format.js';

const SERIES_COLORS = ['#3B82F6', '#22D3EE', '#8B5CF6'];
const OPTION_IDS = ['ondemand-iaas', 'reserved-iaas', 'paas', 'saas', 'onpremise'];

function findOption(scenario, id) {
  return scenario.estimate.costs.options.find((option) => option.id === id);
}

export default function ComparePage() {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const {
    scenarios,
    scenariosLoading,
    compareIds,
    toggleCompare,
    seedDemoScenarios,
    seeding,
    applyWorkload,
    addToast,
    refreshScenarios,
  } = useApp();
  const autoSelected = useRef(false);

  /* On first load, pick up to three saved scenarios so the page is immediately useful. */
  useEffect(() => {
    if (autoSelected.current || scenariosLoading) return;
    if (scenarios.length === 0) return;
    autoSelected.current = true;
    if (compareIds.length === 0) {
      scenarios.slice(0, 3).forEach((scenario) => toggleCompare(scenario.id));
    }
  }, [scenarios, scenariosLoading, compareIds.length, toggleCompare]);

  const selected = useMemo(
    () =>
      compareIds
        .map((id) => scenarios.find((scenario) => scenario.id === id))
        .filter(Boolean)
        .slice(0, 3),
    [compareIds, scenarios],
  );

  const bestMonthly = selected.length
    ? selected.reduce((best, scenario) =>
        scenario.estimate.metrics.monthlyCost < best.estimate.metrics.monthlyCost ? scenario : best,
      )
    : null;
  const lowestBreach = selected.length
    ? selected.reduce((best, scenario) =>
        scenario.estimate.metrics.slaBreachHours < best.estimate.metrics.slaBreachHours ? scenario : best,
      )
    : null;
  const monthlyValues = selected.map((scenario) => scenario.estimate.metrics.monthlyCost);
  const spread = monthlyValues.length > 1 ? Math.max(...monthlyValues) - Math.min(...monthlyValues) : 0;

  const chartData = OPTION_IDS.map((id) => {
    const row = { name: OPTION_SHORT[id] };
    selected.forEach((scenario, index) => {
      row[`s${index}`] = findOption(scenario, id)?.total ?? 0;
    });
    return row;
  });

  const metricRows = [
    {
      label: 'Recommended service',
      render: (scenario) => <Pill tone="blue">{scenario.estimate.recommendation.serviceModel}</Pill>,
    },
    {
      label: 'Recommended deployment',
      render: (scenario) => <Pill tone="violet">{scenario.estimate.recommendation.deploymentModel}</Pill>,
    },
    { label: 'Users', render: (scenario) => formatNumber(scenario.workload.users) },
    { label: 'Peak traffic', render: (scenario) => `${formatNumber(scenario.workload.peakRps)} req/s` },
    { label: 'Traffic pattern', render: (scenario) => scenario.estimate.traffic.templateName },
    {
      label: 'Monthly estimate',
      highlight: 'best',
      render: (scenario) => (
        <strong className="compare-money">{inr(scenario.estimate.metrics.monthlyCost)}</strong>
      ),
    },
    {
      label: 'Required instances at peak',
      render: (scenario) => `${scenario.estimate.metrics.requiredInstancesPeak} Small VMs`,
    },
    {
      label: 'Peak traffic on demand plan',
      render: (scenario) => `${scenario.estimate.metrics.recommendedPlanPeakInstances} × ${scenario.estimate.metrics.recommendedPlanVmName} VM`,
    },
    {
      label: 'Elasticity savings',
      render: (scenario) => `${inr(scenario.estimate.metrics.elasticitySavingsMonthly)}/mo`,
    },
    {
      label: 'SLA breach hours',
      render: (scenario) => {
        const hours = scenario.estimate.metrics.slaBreachHours;
        return <span className={`status-badge ${hours > 0 ? 'breach' : 'ok'}`}>{hours} h / 24h</span>;
      },
    },
    ...OPTION_IDS.map((id) => ({
      label: `Cost · ${OPTION_SHORT[id]}`,
      sub: true,
      render: (scenario) => inr(findOption(scenario, id)?.total ?? 0),
    })),
  ];

  const openScenario = (scenario) => {
    if (applyWorkload(scenario.workload)) {
      addToast(`Loaded “${scenario.name}” into the estimator.`, 'success');
      navigate('/estimator');
    }
  };

  return (
    <div className="page compare-page">
      <PageHeader
        eyebrow="Scenario Comparison"
        title="Put your options side by side."
        description="Pick up to three saved scenarios. Compare the model choice, monthly estimate, all five cost options, peak capacity and SLA risk in one view."
        actions={
          <>
            <MagneticButton to="/scenarios" variant="secondary" icon={FolderOpen}>
              Scenario library
            </MagneticButton>
            <MagneticButton to="/estimator" icon={Plus}>
              New scenario
            </MagneticButton>
          </>
        }
      />

      {/* Picker */}
      {scenarios.length > 0 && (
        <GlassCard className="compare-picker" hover={false}>
          <div className="compare-picker-head">
            <div>
              <span className="eyebrow">Choose scenarios</span>
              <h2>Pick up to three</h2>
            </div>
            <Pill tone="cyan" icon={GitCompareArrows}>{selected.length} of 3 selected</Pill>
          </div>
          <div className="compare-picks">
            {scenarios.map((scenario) => {
              const active = compareIds.includes(scenario.id);
              return (
                <button
                  key={scenario.id}
                  type="button"
                  className={`compare-pick ${active ? 'is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => toggleCompare(scenario.id)}
                >
                  <span className="compare-pick-check">{active ? <Check size={14} /> : <Plus size={14} />}</span>
                  <span className="compare-pick-copy">
                    <strong>{scenario.name}</strong>
                    <small>{scenario.estimate.recommendation.serviceModel} · {scenario.estimate.recommendation.deploymentModel} · {inrCompact(scenario.estimate.metrics.monthlyCost)}/mo</small>
                  </span>
                </button>
              );
            })}
          </div>
        </GlassCard>
      )}

      {scenariosLoading && scenarios.length === 0 ? (
        <GlassCard className="empty-card" hover={false}>
          <div className="compare-loading">
            <SkeletonBlock width="42%" height={28} />
            <SkeletonBlock width="100%" height={260} radius={16} />
          </div>
        </GlassCard>
      ) : scenarios.length === 0 ? (
        <GlassCard className="empty-card" hover={false}>
          <EmptyState
            icon={FolderOpen}
            title="No saved scenarios to compare yet"
            text="Save at least one workload in the estimator, or load three demo scenarios to see the comparison page in action."
          >
            <MagneticButton to="/estimator" icon={Plus}>Create a scenario</MagneticButton>
            <MagneticButton variant="secondary" onClick={() => seedDemoScenarios()} icon={Sparkles} disabled={seeding}>
              {seeding ? 'Creating demo scenarios…' : 'Load 3 demo scenarios'}
            </MagneticButton>
          </EmptyState>
          <p className="empty-note">
            Already saved something elsewhere? <button type="button" className="text-link as-button" onClick={() => refreshScenarios()}>Refresh the library</button>
          </p>
        </GlassCard>
      ) : selected.length === 0 ? (
        <GlassCard className="empty-card" hover={false}>
          <EmptyState
            compact
            icon={GitCompareArrows}
            title="Pick a scenario above"
            text="Select one, two or three saved scenarios to build the side-by-side view."
          />
        </GlassCard>
      ) : (
        <>
          {/* Insights */}
          <div className="compare-insights">
            <GlassCard className="compare-insight" delay={0.02}>
              <span className="cost-insight-icon tone-green"><Award size={17} aria-hidden="true" /></span>
              <div>
                <span className="eyebrow">Lowest monthly estimate</span>
                <strong>{bestMonthly?.name}</strong>
                <p>{inr(bestMonthly?.estimate.metrics.monthlyCost)} per month with {bestMonthly?.estimate.recommendation.monthlyOptionName}.</p>
              </div>
            </GlassCard>
            <GlassCard className="compare-insight" delay={0.06}>
              <span className="cost-insight-icon tone-cyan"><BarChart3 size={17} aria-hidden="true" /></span>
              <div>
                <span className="eyebrow">Monthly cost spread</span>
                <strong>{inr(spread)}</strong>
                <p>{selected.length > 1 ? 'Difference between the most and least expensive selected scenarios.' : 'Add another scenario to see the spread.'}</p>
              </div>
            </GlassCard>
            <GlassCard className="compare-insight" delay={0.1}>
              <span className="cost-insight-icon tone-violet"><Activity size={17} aria-hidden="true" /></span>
              <div>
                <span className="eyebrow">Lowest SLA risk</span>
                <strong>{lowestBreach?.name}</strong>
                <p>{lowestBreach?.estimate.metrics.slaBreachHours} breach hour(s) in the 24-hour IaaS simulation.</p>
              </div>
            </GlassCard>
          </div>

          {/* Chart */}
          <GlassCard className="chart-card compare-chart-card" delay={0.03}>
            <div className="card-head">
              <div>
                <span className="eyebrow">All five cost options</span>
                <h3>Monthly total by scenario</h3>
                <p>Grouped bars compare on-demand IaaS, reserved IaaS, PaaS, SaaS and on-premise for each selected scenario.</p>
              </div>
              <div className="chart-legend compare-legend">
                {selected.map((scenario, index) => (
                  <span key={scenario.id}><i style={{ background: SERIES_COLORS[index] }} /> {scenario.name}</span>
                ))}
              </div>
            </div>
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height={340}>
                <BarChart data={chartData} margin={{ top: 14, right: 6, left: -4, bottom: 0 }} accessibilityLayer>
                  <CartesianGrid stroke="rgba(148,163,184,.1)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fill: '#64748B', fontSize: 11 }} tickLine={false} axisLine={false} width={62} tickFormatter={inrCompact} />
                  <Tooltip
                    cursor={{ fill: 'rgba(148,163,184,.06)' }}
                    content={<ChartTooltip formatter={(value) => inr(value)} />}
                  />
                  {selected.map((scenario, index) => (
                    <Bar
                      key={scenario.id}
                      dataKey={`s${index}`}
                      name={scenario.name}
                      fill={SERIES_COLORS[index]}
                      fillOpacity={0.86}
                      radius={[5, 5, 1, 1]}
                      maxBarSize={30}
                      animationDuration={900}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="compare-color-note">
              Bar colours show the selected scenarios. Option colours in the cost page are separate from this chart.
            </p>
          </GlassCard>

          {/* Table */}
          <GlassCard className="table-card compare-table-card" delay={0.05}>
            <div className="card-head">
              <div>
                <span className="eyebrow">Side-by-side detail</span>
                <h3>Decision scorecard</h3>
                <p>The lowest monthly estimate is highlighted in green. Cost rows use the same ABES Cloud rate card for every scenario.</p>
              </div>
              <Pill tone="slate">{selected.length} scenario{selected.length === 1 ? '' : 's'}</Pill>
            </div>
            <div className="table-scroll">
              <table className="data-table compare-table">
                <thead>
                  <tr>
                    <th scope="col">Metric</th>
                    {selected.map((scenario, index) => (
                      <th scope="col" key={scenario.id}>
                        <span className="compare-th">
                          <i style={{ background: SERIES_COLORS[index] }} />
                          {scenario.name}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {metricRows.map((row) => (
                    <tr key={row.label} className={row.sub ? 'is-sub' : ''}>
                      <th scope="row">{row.label}</th>
                      {selected.map((scenario) => {
                        const isBest = row.highlight === 'best' && bestMonthly && scenario.id === bestMonthly.id;
                        return (
                          <td key={scenario.id} className={isBest ? 'is-best' : ''}>
                            {row.render(scenario)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr className="compare-open-row">
                    <th scope="row">Load into estimator</th>
                    {selected.map((scenario) => (
                      <td key={scenario.id}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openScenario(scenario)}>
                          <ArrowUpRight size={15} aria-hidden="true" />
                          <span>Open scenario</span>
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </GlassCard>

          <div className="compare-footnote">
            <ShieldAlert size={15} aria-hidden="true" />
            <span>Numbers are recalculated by the API whenever the library is fetched. Scenario {selected.length === 1 ? 'is' : 'are'} not changed by viewing this page.</span>
            <Link to="/scenarios" className="text-link">Manage scenarios <ArrowRight size={14} aria-hidden="true" /></Link>
          </div>
        </>
      )}
    </div>
  );
}
