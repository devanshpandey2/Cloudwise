import { useId, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AppWindow,
  ArrowRight,
  Check,
  CheckCircle2,
  Cloud,
  GitMerge,
  Globe2,
  Layers,
  MinusCircle,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  User,
  UsersRound,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  GlassCard,
  MagneticButton,
  PageHeader,
  Pill,
  SectionHeading,
} from '../components/ui.jsx';
import { formatNumber } from '../lib/format.js';

const EASE = [0.22, 1, 0.36, 1];

const SERVICE_ICONS = { iaas: Server, paas: Layers, saas: AppWindow };
const SERVICE_TONES = { iaas: 'blue', paas: 'cyan', saas: 'violet' };
const DEPLOYMENT_ICONS = { public: Globe2, private: ShieldCheck, hybrid: GitMerge, community: UsersRound };
const DEPLOYMENT_TONES = { public: 'blue', private: 'cyan', hybrid: 'violet', community: 'slate' };

function AnimatedCheck({ size = 18 }) {
  return (
    <svg className="animated-check" width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <motion.path
        d="M5 12.6l4.2 4.2L19.2 7"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.55, delay: 0.12, ease: EASE }}
      />
    </svg>
  );
}

function ModelIcon({ icon: Icon, tone }) {
  return (
    <span className={`model-icon tone-${tone}`} aria-hidden="true">
      <span className="model-icon-orbit orbit-one" />
      <span className="model-icon-orbit orbit-two" />
      <span className="model-icon-tile"><Icon size={25} /></span>
    </span>
  );
}

function ModelCard({ model, selected, index, reduce }) {
  const ref = useRef();
  const icon = SERVICE_ICONS[model.key] || Server;
  const tone = SERVICE_TONES[model.key] || 'blue';

  const handleMove = (event) => {
    if (reduce) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    event.currentTarget.style.setProperty('--ry', `${(x * 5).toFixed(2)}deg`);
    event.currentTarget.style.setProperty('--rx', `${(-y * 4).toFixed(2)}deg`);
  };
  const handleLeave = (event) => {
    event.currentTarget.style.setProperty('--ry', '0deg');
    event.currentTarget.style.setProperty('--rx', '0deg');
  };

  return (
    <motion.div
      className="model-card-wrap"
      initial={reduce ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.58, delay: index * 0.07, ease: EASE }}
    >
      <article
        ref={ref}
        className={`model-card glass tone-${tone} ${selected ? 'is-selected' : 'is-muted'}`}
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        aria-label={`${model.label}: ${selected ? 'recommended' : 'not selected'}`}
      >
        {selected && <span className="selected-glow" aria-hidden="true" />}
        <div className="model-card-head">
          <ModelIcon icon={icon} tone={tone} />
          <div className="model-status">
            {selected ? (
              <Pill tone="cyan" icon={Check} className="selected-pill">Recommended</Pill>
            ) : (
              <Pill tone="slate" icon={MinusCircle}>Not selected</Pill>
            )}
          </div>
        </div>

        <div className="model-title-row">
          <div>
            <h3>{model.label}</h3>
            <span>{model.name}</span>
          </div>
          {selected && (
            <span className="check-badge" aria-hidden="true">
              <AnimatedCheck size={20} />
            </span>
          )}
        </div>

        <p className="model-summary">{model.summary}</p>

        <div className="model-resp">
          <div>
            <span><User size={13} aria-hidden="true" /> You manage</span>
            <p>{model.youManage}</p>
          </div>
          <div>
            <span><Cloud size={13} aria-hidden="true" /> Provider manages</span>
            <p>{model.providerManages}</p>
          </div>
        </div>

        <div className={`model-verdict ${selected ? 'is-yes' : ''}`}>
          {selected ? <CheckCircle2 size={16} aria-hidden="true" /> : <MinusCircle size={16} aria-hidden="true" />}
          <p>{model.verdict}</p>
        </div>

        <div className="model-best">
          <span>Best for</span>
          <p>{model.bestFor}</p>
        </div>
      </article>
    </motion.div>
  );
}

function DeploymentCard({ model, index, reduce }) {
  const Icon = DEPLOYMENT_ICONS[model.key] || Globe2;
  const tone = DEPLOYMENT_TONES[model.key] || 'slate';
  const selected = model.selected;

  return (
    <motion.article
      className={`deployment-card glass tone-${tone} ${selected ? 'is-selected' : ''} ${!model.available ? 'is-unavailable' : ''}`}
      initial={reduce ? false : { opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.5, delay: index * 0.06, ease: EASE }}
    >
      <div className="deployment-head">
        <span className={`deployment-icon tone-${tone}`}><Icon size={21} aria-hidden="true" /></span>
        {selected ? (
          <span className="check-badge small" aria-hidden="true"><AnimatedCheck size={17} /></span>
        ) : (
          <span className="deployment-state">{model.available ? 'Not selected' : 'Explained only'}</span>
        )}
      </div>
      <h3>{model.label}</h3>
      <p className="deployment-summary">{model.summary}</p>
      <div className={`model-verdict ${selected ? 'is-yes' : ''}`}>
        {selected ? <CheckCircle2 size={15} aria-hidden="true" /> : <MinusCircle size={15} aria-hidden="true" />}
        <p>{model.verdict}</p>
      </div>
      <div className="model-best">
        <span>Best for</span>
        <p>{model.bestFor}</p>
      </div>
    </motion.article>
  );
}

function DecisionFlow({ workload, rec }) {
  const rawId = useId();
  const gradientId = `flow-${rawId.replace(/:/g, '')}`;
  const reduce = useReducedMotion();

  const inputs = [
    {
      label: 'OS-level control',
      value: workload.osControl ? 'Required' : 'Not required',
      tone: workload.osControl ? '#22d3ee' : '#64748b',
    },
    {
      label: 'Campus data',
      value: workload.campusData ? 'Must stay on campus' : 'No restriction',
      tone: workload.campusData ? '#a78bfa' : '#64748b',
    },
    {
      label: 'Users + peak traffic',
      value: `${formatNumber(workload.users)} users · ${formatNumber(workload.peakRps)} req/s`,
      tone: '#60a5fa',
    },
  ];

  const inCenters = [62, 126, 190];
  const outCenters = [82, 180];
  const inX = 248;
  const outX = 632;
  const pathFor = (iy, oy) => `M ${inX} ${iy} C 414 ${iy}, 438 ${oy}, ${outX} ${oy}`;

  const servicePaths = inCenters.map((iy) => pathFor(iy, outCenters[0]));
  const deploymentPaths = [pathFor(inCenters[0], outCenters[1]), pathFor(inCenters[1], outCenters[1])];

  return (
    <div className="decision-flow">
      <svg
        className="flow-svg"
        viewBox="0 0 900 252"
        role="img"
        aria-label={`Decision flow. Inputs: OS-level control ${inputs[0].value}, campus data ${inputs[1].value}, ${inputs[2].value}. Output: ${rec.serviceModel} on ${rec.deploymentModel}.`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#3B82F6" />
            <stop offset="0.55" stopColor="#22D3EE" />
            <stop offset="1" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>

        {/* Faint base connections */}
        {inCenters.map((iy) =>
          outCenters.map((oy) => (
            <path key={`base-${iy}-${oy}`} d={pathFor(iy, oy)} className="flow-base" />
          )),
        )}

        {/* Active flow to the service output */}
        {servicePaths.map((d, index) => (
          <g key={`service-${index}`}>
            <path
              d={d}
              fill="none"
              stroke={`url(#${gradientId})`}
              strokeWidth="2.1"
              strokeLinecap="round"
              className={`flow-active ${reduce ? 'is-static' : ''}`}
              style={{ animationDelay: `${index * -0.55}s` }}
            />
            {!reduce && (
              <circle r="3.4" fill="#a5f3fc">
                <animateMotion dur="3.2s" begin={`${index * 0.45}s`} repeatCount="indefinite" path={d} />
              </circle>
            )}
          </g>
        ))}

        {/* Active flow to the deployment output */}
        {deploymentPaths.map((d, index) => (
          <g key={`deploy-${index}`}>
            <path
              d={d}
              fill="none"
              stroke={`url(#${gradientId})`}
              strokeWidth="2.1"
              strokeLinecap="round"
              className={`flow-active ${reduce ? 'is-static' : ''}`}
              style={{ animationDelay: `${index * -0.7}s` }}
            />
            {!reduce && (
              <circle r="3.4" fill="#c4b5fd">
                <animateMotion dur="3.5s" begin={`${index * 0.5}s`} repeatCount="indefinite" path={d} />
              </circle>
            )}
          </g>
        ))}

        {/* Input nodes */}
        {inputs.map((input, index) => {
          const cy = inCenters[index];
          return (
            <g key={input.label}>
              <rect x="22" y={cy - 28} width="226" height="56" rx="15" fill="rgba(11,17,32,.88)" stroke="rgba(148,163,184,.22)" />
              <circle cx="42" cy={cy} r="5" fill={input.tone} />
              <text x="57" y={cy - 5} className="flow-label">{input.label}</text>
              <text x="57" y={cy + 15} className="flow-value">{input.value}</text>
            </g>
          );
        })}

        {/* Output nodes */}
        <g>
          <rect x={outX} y="46" width="244" height="72" rx="17" fill="rgba(8,27,45,.92)" stroke="#22D3EE" strokeOpacity="0.75" strokeWidth="1.4" />
          <text x="650" y="69" className="flow-kicker">SERVICE MODEL</text>
          <text x="650" y="99" className="flow-output">{rec.serviceModel}</text>
          <circle cx="850" cy="82" r="13" fill="rgba(34,211,238,.14)" />
          <path d="M844 82.5l4 4 8-9" fill="none" stroke="#67e8f9" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <g>
          <rect x={outX} y="144" width="244" height="72" rx="17" fill="rgba(20,16,45,.92)" stroke="#A78BFA" strokeOpacity="0.7" strokeWidth="1.4" />
          <text x="650" y="167" className="flow-kicker">DEPLOYMENT MODEL</text>
          <text x="650" y="197" className="flow-output">{rec.deploymentModel}</text>
          <circle cx="850" cy="180" r="13" fill="rgba(167,139,250,.14)" />
          <path d="M844 180.5l4 4 8-9" fill="none" stroke="#c4b5fd" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>

      {/* Compact stacked version for small screens */}
      <div className="flow-mobile" aria-hidden="true">
        <div className="flow-m-inputs">
          {inputs.map((input) => (
            <span key={input.label}>
              <i style={{ background: input.tone }} />
              <small>{input.label}</small>
              <strong>{input.value}</strong>
            </span>
          ))}
        </div>
        <div className="flow-m-connector">
          <span />
          <i />
          <i />
          <span />
        </div>
        <div className="flow-m-outputs">
          <div className="is-service">
            <small>Service model</small>
            <strong>{rec.serviceModel}</strong>
            <Check size={16} />
          </div>
          <div className="is-deployment">
            <small>Deployment model</small>
            <strong>{rec.deploymentModel}</strong>
            <Check size={16} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RecommendationsPage() {
  const reduce = useReducedMotion();
  const { estimate, workload } = useApp();

  if (!estimate) {
    return (
      <div className="page-loader">
        <span className="scene-loader-ring" />
        <p>Generating your recommendation…</p>
      </div>
    );
  }

  const { recommendation: rec } = estimate;
  const matchedReasons = [...rec.serviceFactors, ...rec.deploymentFactors].filter((factor) => factor.matched);

  return (
    <div className="page recommendations-page">
      <PageHeader
        eyebrow="Cloud Recommendations"
        title={<>The right model, with <span className="grad-soft">reasons you can inspect.</span></>}
        description="No random output and no hidden scoring. Every selection below comes from the rule-based engine using your workload answers and the ABES Cloud rate card."
        actions={
          <>
            <MagneticButton to="/estimator" variant="secondary" icon={SlidersHorizontal}>
              Change workload
            </MagneticButton>
            <MagneticButton to="/cost-comparison" iconAfter={ArrowRight}>
              See the cost impact
            </MagneticButton>
          </>
        }
      />

      {/* Recommendation hero */}
      <GlassCard className="rec-hero" hover={false}>
        <div className="rec-hero-copy">
          <Pill tone="cyan" icon={Sparkles}>Rule-based recommendation</Pill>
          <h2>
            Use <span className="grad-soft">{rec.serviceModel}</span> on a <span className="grad-violet">{rec.deploymentModel}</span>.
          </h2>
          <p>{rec.serviceReason}</p>
          <p>{rec.deploymentReason}</p>
          <div className="rec-hero-badges">
            <div>
              <span>Service model</span>
              <strong>{rec.serviceModel}</strong>
              <small>{rec.serviceName}</small>
            </div>
            <div>
              <span>Deployment model</span>
              <strong>{rec.deploymentModel}</strong>
              <small>Matched to campus data needs</small>
            </div>
            <div>
              <span>Matching cost option</span>
              <strong>{rec.monthlyOptionName}</strong>
              <small>{formatNumber(rec.monthlyCost)} INR per month</small>
            </div>
          </div>
        </div>

        <motion.aside
          className="explanation-panel glass"
          animate={reduce ? undefined : { y: [0, -6, 0] }}
          transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
        >
          <div className="explanation-head">
            <span className="explanation-icon"><Sparkles size={17} aria-hidden="true" /></span>
            <div>
              <span className="eyebrow">Explanation panel</span>
              <h3>Why these rules fired</h3>
            </div>
          </div>
          <ul className="explanation-list">
            {matchedReasons.map((factor) => (
              <li key={factor.label}>
                <span className="explanation-check"><AnimatedCheck size={14} /></span>
                <div>
                  <strong>{factor.label}</strong>
                  <p>{factor.detail}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="explanation-foot">
            <ShieldCheck size={14} aria-hidden="true" />
            <SpanDeterministic />
          </div>
        </motion.aside>
      </GlassCard>

      {/* Decision flow */}
      <section className="rec-section">
        <SectionHeading
          eyebrow="Decision map"
          title="From two answers to an architecture."
          subtitle="The blue and cyan paths show how your inputs flow into the service choice. Only the relevant inputs feed the deployment choice."
        />
        <GlassCard className="flow-card" hover={false} delay={0.04}>
          <DecisionFlow workload={workload} rec={rec} />
        </GlassCard>
      </section>

      {/* Service models */}
      <section className="rec-section">
        <SectionHeading
          eyebrow="Service models"
          title="IaaS, PaaS or SaaS?"
          subtitle="The question is how much of the stack you want to manage. The glowing card is the engine's answer."
        />
        <div className="model-grid">
          {rec.matrix.service.map((model, index) => (
            <ModelCard key={model.key} model={model} selected={model.selected} index={index} reduce={reduce} />
          ))}
        </div>
      </section>

      {/* Deployment models */}
      <section className="rec-section">
        <SectionHeading
          eyebrow="Deployment models"
          title="Where should it live?"
          subtitle="Campus data needs decide between public, private and hybrid. Community cloud is explained for completeness."
        />
        <div className="deployment-grid">
          {rec.matrix.deployment.map((model, index) => (
            <DeploymentCard key={model.key} model={model} index={index} reduce={reduce} />
          ))}
        </div>
        <p className="rec-note">
          <CheckCircle2 size={15} aria-hidden="true" />
          <span>
            <strong>Why is Community Cloud not selected?</strong> It needs a consortium-membership input. The workload form does not collect one, so the engine explains the model but never auto-selects it.
          </span>
        </p>
      </section>

      {/* CTA */}
      <GlassCard className="rec-cta" hover={false}>
        <div>
          <span className="eyebrow">Next step</span>
          <h3>Turn the recommendation into a monthly number.</h3>
          <p>See how {rec.serviceModel} compares with reserved capacity, SaaS and on-premise infrastructure.</p>
        </div>
        <div className="rec-cta-actions">
          <MagneticButton to="/cost-comparison" iconAfter={ArrowRight}>Compare costs</MagneticButton>
          <MagneticButton to="/elasticity" variant="secondary" iconAfter={ArrowRight}>Test elasticity</MagneticButton>
        </div>
      </GlassCard>
    </div>
  );
}

function SpanDeterministic() {
  return <span>Deterministic engine · same input always gives the same answer.</span>;
}
