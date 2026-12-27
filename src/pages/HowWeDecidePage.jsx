import {
  Activity,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Clock,
  GitCompareArrows,
  Info,
  Layers,
  Scale,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { GlassCard, MagneticButton, PageHeader, Pill, SectionHeading } from '../components/ui.jsx';
import { formatNumber, inr } from '../lib/format.js';
import { RATE_CARD, TRAFFIC_TEMPLATES } from '../../shared/rateCard.js';

const SERVICE_RULES = [
  { condition: 'OS-level control is required', result: 'IaaS', tone: 'blue', why: 'You must manage the operating system, so you rent virtual machines.' },
  { condition: 'No OS control · 1–25 users · peak ≤ 100 req/s', result: 'SaaS', tone: 'violet', why: 'A small, standard workload can use ready-made software.' },
  { condition: 'No OS control · every other case', result: 'PaaS', tone: 'cyan', why: 'You need a custom app, but not the operating system.' },
];

const DEPLOYMENT_RULES = [
  { condition: 'Campus data + OS control', result: 'Private Cloud', tone: 'cyan', why: 'Data and the full stack stay under campus governance.' },
  { condition: 'Campus data, no OS control', result: 'Hybrid Cloud', tone: 'violet', why: 'Sensitive data stays local; the managed app runs in the cloud.' },
  { condition: 'No campus data requirement', result: 'Public Cloud', tone: 'blue', why: 'Fastest path to capacity with the least overhead.' },
  { condition: 'Consortium membership (not collected)', result: 'Community Cloud', tone: 'slate', why: 'Explained for completeness, never auto-selected.' },
];

const FORMULAS = [
  {
    id: 'ondemand',
    title: 'On-demand IaaS',
    icon: Server,
    tone: 'blue',
    lines: [
      'required[h] = max(1, ceil(RPS[h] ÷ (cap × 0.70)))',
      'compute(v) = Σ requiredᵥ[h] × rateᵥ × 30',
      'choose the single VM size with the lowest compute',
    ],
  },
  {
    id: 'reserved',
    title: 'Reserved IaaS',
    icon: ShieldCheck,
    tone: 'cyan',
    lines: [
      'peakReq(v) = max(1, ceil(peakRPS ÷ (capᵥ × 0.70)))',
      'compute(v) = peakReq(v) × 720 × rateᵥ × 0.60',
      'choose the cheapest reserved VM size (40% off)',
    ],
  },
  {
    id: 'paas',
    title: 'PaaS',
    icon: Layers,
    tone: 'violet',
    lines: [
      'required[h] = max(1, ceil(RPS[h] ÷ (150 × 0.70)))',
      'compute = Σ required[h] × ₹6 × 30',
      'uses ideal required hours, not the delayed simulation',
    ],
  },
  {
    id: 'saas',
    title: 'SaaS',
    icon: Sparkles,
    tone: 'sky',
    lines: [
      'compute = users × ₹150 per month',
      'capacity is unlimited',
      'traffic and instance count do not change the compute price',
    ],
  },
  {
    id: 'onprem',
    title: 'On-premise',
    icon: Scale,
    tone: 'amber',
    lines: [
      'servers = max(1, ceil(peakRPS ÷ (400 × 0.70)))',
      'per server = ₹2,40,000 ÷ 36 + ₹3,000',
      'compute = servers × (₹6,666.67 + ₹3,000) per month',
    ],
  },
];

export default function HowWeDecidePage() {
  const { estimate } = useApp();
  const rec = estimate.recommendation;
  const metrics = estimate.metrics;
  const sim = estimate.elasticity.iaas;
  const paas = estimate.elasticity.paas;

  return (
    <div className="page rules-page">
      <PageHeader
        eyebrow="Transparent by design"
        title={<>The rules behind <span className="grad-soft">every answer.</span></>}
        description="CloudWise does not use a black-box score. Recommendations, monthly costs and scaling behaviour all come from the deterministic rules below, applied to the fictional ABES Cloud rate card."
        actions={
          <>
            <MagneticButton to="/estimator" variant="secondary" icon={SlidersHorizontal}>Change workload</MagneticButton>
            <MagneticButton to="/recommendations" icon={Sparkles} iconAfter={ArrowRight}>See live recommendation</MagneticButton>
          </>
        }
      />

      {/* Worked example */}
      <GlassCard className="rules-example" hover={false}>
        <div className="rules-example-copy">
          <span className="eyebrow">Worked example · current draft</span>
          <h2>{estimate.workload.name}</h2>
          <p>
            {formatNumber(estimate.workload.users)} users, {formatNumber(estimate.workload.peakRps)} req/s peak,{' '}
            {formatNumber(estimate.workload.storageGB)} GB storage, {formatNumber(estimate.workload.dataOutGB)} GB transfer,{' '}
            {estimate.workload.osControl ? 'OS control on' : 'OS control off'}, {estimate.workload.campusData ? 'campus data on' : 'campus data off'}.
          </p>
          <div className="rules-example-tags">
            <Pill tone="blue">{rec.serviceModel}</Pill>
            <Pill tone="violet">{rec.deploymentModel}</Pill>
            <Pill tone="cyan">{estimate.traffic.templateName}</Pill>
          </div>
        </div>
        <div className="rules-example-stats">
          <div><span>Monthly estimate</span><strong>{inr(metrics.monthlyCost)}</strong></div>
          <div><span>Peak Small VMs</span><strong>{metrics.requiredInstancesPeak}</strong></div>
          <div><span>Elastic savings</span><strong>{inr(metrics.elasticitySavingsMonthly)}</strong></div>
          <div><span>SLA breach hours</span><strong>{metrics.slaBreachHours}</strong></div>
        </div>
      </GlassCard>

      {/* 1. Recommendation rules */}
      <section className="rules-section">
        <SectionHeading
          eyebrow="01 · Recommendation"
          title="Two control answers, two decisions."
          subtitle="Rules run in order. The first service rule that matches wins. Deployment is decided separately from the service model."
        />
        <div className="rules-two-col">
          <GlassCard className="rule-table-card" delay={0.02}>
            <div className="card-head">
              <div>
                <span className="eyebrow">Service model</span>
                <h3>How IaaS, PaaS or SaaS is chosen</h3>
              </div>
              <Pill tone="blue">{rec.serviceModel}</Pill>
            </div>
            <div className="table-scroll">
              <table className="data-table rule-table">
                <thead><tr><th>Condition (in priority order)</th><th>Result</th><th>Reason</th></tr></thead>
                <tbody>
                  {SERVICE_RULES.map((rule) => (
                    <tr key={rule.condition} className={rec.matrix.service.find((item) => item.label === rule.result)?.selected ? 'is-match' : ''}>
                      <td>{rule.condition}</td>
                      <td><Pill tone={rule.tone}>{rule.result}</Pill></td>
                      <td>{rule.why}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>

          <GlassCard className="rule-table-card" delay={0.05}>
            <div className="card-head">
              <div>
                <span className="eyebrow">Deployment model</span>
                <h3>How Public, Private or Hybrid is chosen</h3>
              </div>
              <Pill tone="violet">{rec.deploymentModel}</Pill>
            </div>
            <div className="table-scroll">
              <table className="data-table rule-table">
                <thead><tr><th>Condition</th><th>Result</th><th>Reason</th></tr></thead>
                <tbody>
                  {DEPLOYMENT_RULES.map((rule) => (
                    <tr key={rule.condition} className={rec.matrix.deployment.find((item) => item.label === rule.result)?.selected ? 'is-match' : ''}>
                      <td>{rule.condition}</td>
                      <td><Pill tone={rule.tone}>{rule.result}</Pill></td>
                      <td>{rule.why}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </div>
      </section>

      {/* 2. Rate card */}
      <section className="rules-section">
        <SectionHeading
          eyebrow="02 · Rate card"
          title="Fictional ABES Cloud rates, version 2026.1."
          subtitle="These are educational prices, not real provider quotes. Every page and API response reads the same constants from shared/rateCard.js."
        />
        <div className="rules-two-col">
          <GlassCard className="rate-table-card" delay={0.02}>
            <div className="card-head">
              <div>
                <span className="eyebrow">IaaS instances</span>
                <h3>VM sizes and hourly rates</h3>
              </div>
              <Pill tone="cyan">Target use 70%</Pill>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr><th>Size</th><th>vCPU</th><th>RAM</th><th>Raw req/s</th><th>Effective req/s</th><th>On-demand / h</th><th>Reserved / h</th></tr>
                </thead>
                <tbody>
                  {RATE_CARD.iaas.map((vm) => (
                    <tr key={vm.id}>
                      <td><strong>{vm.name}</strong></td>
                      <td>{vm.vcpu}</td>
                      <td>{vm.ramGb} GB</td>
                      <td>{vm.capacityRps}</td>
                      <td>{Math.round(vm.capacityRps * RATE_CARD.targetUtilization)}</td>
                      <td>{inr(vm.hourlyInr)}</td>
                      <td>{inr(vm.hourlyInr * 0.6, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="card-footnote">Reserved IaaS gets a 40% discount but is billed for all 720 hours at the peak requirement.</p>
          </GlassCard>

          <GlassCard className="rate-table-card" delay={0.05}>
            <div className="card-head">
              <div>
                <span className="eyebrow">Everything else</span>
                <h3>Platform, software and campus rates</h3>
              </div>
              <Pill tone="slate">INR · 30-day month</Pill>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Item</th><th>Rate</th><th>Capacity / rule</th></tr></thead>
                <tbody>
                  <tr><td><strong>PaaS instance</strong></td><td>{inr(RATE_CARD.paas.hourlyInr)} / hour</td><td>150 req/s raw · 105 effective · max +1 per hour</td></tr>
                  <tr><td><strong>SaaS</strong></td><td>{inr(RATE_CARD.saas.inrPerUserMonth)} / user / month</td><td>Unlimited capacity</td></tr>
                  <tr><td><strong>On-premise server</strong></td><td>{inr(RATE_CARD.onPremise.serverCapexInr)} one-time</td><td>400 req/s raw · 280 effective · 36-month amortisation</td></tr>
                  <tr><td><strong>On-premise upkeep</strong></td><td>{inr(RATE_CARD.onPremise.upkeepPerServerMonthInr)} / server / month</td><td>Power, cooling and basic maintenance</td></tr>
                  <tr><td><strong>Storage</strong></td><td>{inr(RATE_CARD.ancillary.storagePerGbMonthInr)} / GB / month</td><td>Added to every option</td></tr>
                  <tr><td><strong>Data transfer out</strong></td><td>{inr(RATE_CARD.ancillary.dataTransferOutPerGbInr)} / GB</td><td>Added to every option</td></tr>
                </tbody>
              </table>
            </div>
            <p className="card-footnote">On-premise monthly server cost = ₹2,40,000 ÷ 36 + ₹3,000 = ₹9,666.67 per server.</p>
          </GlassCard>
        </div>
      </section>

      {/* 3. Cost formulas */}
      <section className="rules-section">
        <SectionHeading
          eyebrow="03 · Monthly cost"
          title="Five options, one shared formula for extras."
          subtitle="A 30-day month is 720 hours. The 24-hour traffic curve repeats for all 30 days. Storage and outbound transfer are added to every option."
        />
        <div className="formula-banner glass">
          <Calculator size={18} aria-hidden="true" />
          <div>
            <code>extras = storageGB × ₹2 + dataOutGB × ₹5</code>
            <code>monthlyTotal = monthlyCompute + extras</code>
          </div>
          <span>Same extras for every option</span>
        </div>
        <div className="formula-grid">
          {FORMULAS.map((formula, index) => {
            const Icon = formula.icon;
            return (
              <GlassCard key={formula.id} className={`formula-card tone-${formula.tone}`} delay={index * 0.04}>
                <div className="formula-head">
                  <span className={`formula-icon tone-${formula.tone}`}><Icon size={18} aria-hidden="true" /></span>
                  <h3>{formula.title}</h3>
                </div>
                <div className="formula-code">
                  {formula.lines.map((line) => <code key={line}>{line}</code>)}
                </div>
              </GlassCard>
            );
          })}
        </div>
      </section>

      {/* 4. Elasticity */}
      <section className="rules-section">
        <SectionHeading
          eyebrow="04 · Elasticity"
          title="One-hour delay, calculated hour by hour."
          subtitle="The simulator starts at the midnight requirement. Scale-down is immediate; scale-up arrives one hour later. A breach is an hour where active instances are below the 70% requirement."
        />
        <div className="rules-two-col">
          <GlassCard className="elastic-rules-card" delay={0.02}>
            <ol className="delay-steps">
              <li><strong>Required instances:</strong> <code>required[h] = max(1, ceil(RPS[h] ÷ 70))</code> for the IaaS Small VM.</li>
              <li><strong>Midnight start:</strong> <code>active[0] = required[0]</code>. The simulation does not begin under-provisioned at hour 0.</li>
              <li><strong>Arrivals first:</strong> <code>available = active[h−1] + arrivals[h]</code>, where arrivals came from requests made at hour h−1.</li>
              <li><strong>Scale down now:</strong> <code>active[h] = min(required[h], available)</code>. Extra instances switch off in the same hour.</li>
              <li><strong>Scale up later:</strong> <code>deficit = required[h] − active[h]</code>. IaaS requests all of it; PaaS requests at most one instance. Both arrive at h+1.</li>
              <li><strong>Breach hour:</strong> counted when <code>active[h] &lt; required[h]</code>. Fixed provisioning runs <code>max(required)</code> instances for all 24 hours.</li>
            </ol>
          </GlassCard>

          <GlassCard className="elastic-results-card" delay={0.05}>
            <div className="card-head">
              <div>
                <span className="eyebrow">Current draft result</span>
                <h3>IaaS Small VM simulation</h3>
              </div>
              <Pill tone={sim.slaBreachHours > 0 ? 'amber' : 'green'}>{sim.slaBreachHours} breach hour(s)</Pill>
            </div>
            <div className="rules-result-grid">
              <div><span>Fixed at peak</span><strong>{inr(sim.fixedMonthlyCost)}</strong><small>{sim.fixedInstances} × 24h × ₹{sim.hourlyInr} × 30</small></div>
              <div><span>Elastic with delay</span><strong>{inr(sim.elasticMonthlyCost)}</strong><small>{formatNumber(sim.elasticInstanceHours)} instance-hours per month</small></div>
              <div><span>Ideal, no delay</span><strong>{inr(sim.idealMonthlyCost)}</strong><small>{formatNumber(sim.idealInstanceHours)} required instance-hours per month</small></div>
              <div><span>Delayed savings</span><strong className="positive">{inr(sim.delayedSavingsMonthly)}</strong><small>Fixed − elastic compute</small></div>
              <div><span>Ideal savings</span><strong>{inr(sim.idealSavingsMonthly)}</strong><small>Fixed − ideal compute</small></div>
              <div><span>Fixed-plan waste</span><strong>{formatNumber(sim.wastePct, 1)}%</strong><small>(fixed hours − ideal hours) ÷ fixed hours</small></div>
            </div>
            <div className="ios-note">
              <Clock size={15} aria-hidden="true" />
              <span>When a breach occurs, the elastic bill is lower than the ideal bill because service is under-provisioned. Both savings numbers are always shown together.</span>
            </div>
            <p className="card-footnote">PaaS alternative: {paas.slaBreachHours} breach hour(s) because PaaS can add only one instance per hour.</p>
          </GlassCard>
        </div>
      </section>

      {/* 5. Optimisations and limits */}
      <section className="rules-section">
        <SectionHeading
          eyebrow="05 · Beyond the five options"
          title="Extra analysis, with clear boundaries."
          subtitle="These calculations help with negotiation and long-term thinking. They are deliberately separate from the five mandatory monthly options."
        />
        <div className="boundary-grid">
          <GlassCard className="boundary-card" delay={0.02}>
            <span className="boundary-icon tone-violet"><GitCompareArrows size={18} aria-hidden="true" /></span>
            <h3>Mixed reserved + on-demand</h3>
            <p>
              The engine tries every reservation count from zero to the peak requirement for each VM size. Reserved capacity covers the baseload at 60% of the hourly rate; on-demand covers the residual traffic.
            </p>
            <div className="boundary-result">
              <span>Current best mix</span>
              <strong>
                {estimate.mixed.reservedInstances > 0
                  ? `${estimate.mixed.reservedInstances} × ${estimate.mixed.vm.name} reserved + on-demand peaks`
                  : 'Pure on-demand'}
              </strong>
              <small>{inr(estimate.mixed.monthlyTotal)}/month · saves {inr(estimate.mixed.savingVsOnDemand)} compute vs pure on-demand</small>
            </div>
          </GlassCard>

          <GlassCard className="boundary-card" delay={0.05}>
            <span className="boundary-icon tone-amber"><Scale size={18} aria-hidden="true" /></span>
            <h3>On-premise break-even</h3>
            <p>
              Cumulative cash spend = one-time server capex + monthly upkeep + storage + transfer, compared with the cheapest cloud option over 60 months. Hardware replacement is excluded.
            </p>
            <div className="boundary-result">
              <span>Current result</span>
              <strong>{estimate.breakEven.within60Months ? `Break-even in month ${estimate.breakEven.month}` : 'No break-even inside 60 months'}</strong>
              <small>At month 60: on-premise {inr(estimate.breakEven.month60.onPremCumulative)} vs cloud {inr(estimate.breakEven.month60.cloudCumulative)}</small>
            </div>
          </GlassCard>

          <GlassCard className="boundary-card" delay={0.08}>
            <span className="boundary-icon tone-blue"><Info size={18} aria-hidden="true" /></span>
            <h3>Not modelled</h3>
            <ul className="boundary-list">
              <li>GST, taxes and payment fees</li>
              <li>SLA credits and penalties</li>
              <li>Replacement hardware after year 3</li>
              <li>Staff salaries and migration effort</li>
              <li>Provider price changes or discounts</li>
              <li>Real cloud provisioning — this is a simulator</li>
            </ul>
          </GlassCard>

          <GlassCard className="boundary-card" delay={0.11}>
            <span className="boundary-icon tone-cyan"><Activity size={18} aria-hidden="true" /></span>
            <h3>Traffic templates</h3>
            <p>Each template is a 24-value shape. Multiply every value by peak RPS to get the hourly curve.</p>
            <div className="template-list">
              {TRAFFIC_TEMPLATES.map((template) => (
                <div key={template.id} className={template.id === estimate.traffic.templateId ? 'is-active' : ''}>
                  <span className="template-bars" aria-hidden="true">
                    {template.hourlyFactors.map((factor, index) => <i key={index} style={{ height: `${Math.max(8, factor * 100)}%` }} />)}
                  </span>
                  <strong>{template.name}</strong>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      </section>

      <GlassCard className="rules-cta" hover={false}>
        <div>
          <span className="eyebrow">Still curious?</span>
          <h3>Change one input and check the numbers yourself.</h3>
          <p>The fastest way to trust a model is to test its edges. Try a spike, switch on OS control, or drop users below 25.</p>
        </div>
        <div className="rules-cta-actions">
          <MagneticButton to="/estimator" icon={Layers} iconAfter={ArrowRight}>Open the estimator</MagneticButton>
          <MagneticButton to="/about" variant="secondary" icon={CheckCircle2}>About CloudWise</MagneticButton>
        </div>
      </GlassCard>
    </div>
  );
}
