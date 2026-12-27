import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Cloud,
  Compass,
  Cpu,
  Database,
  GitCompareArrows,
  Globe2,
  IndianRupee,
  Layers,
  Network,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Zap,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { MagneticButton, Pill, SectionHeading } from '../components/ui.jsx';
import { SceneBoundary, SceneFallback, SceneLoader } from '../components/SceneBoundary.jsx';
import { useApp } from '../context/AppContext.jsx';
import { useIsMobile, usePrefersReducedMotion } from '../lib/hooks.js';
import { inr, inrCompact, formatNumber } from '../lib/format.js';
import { RATE_CARD } from '../../shared/rateCard.js';

const HeroScene = lazy(() => import('../three/HeroScene.jsx'));

const EASE = [0.22, 1, 0.36, 1];

const heroContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1, delayChildren: 0.18 } },
};

const heroItem = {
  hidden: { opacity: 0, y: 26 },
  show: { opacity: 1, y: 0, transition: { duration: 0.75, ease: EASE } },
};

const WORKFLOW = [
  {
    number: '01',
    title: 'Describe the workload',
    text: 'Set users, peak traffic, storage, transfer and two simple control questions.',
    icon: SlidersHorizontal,
  },
  {
    number: '02',
    title: 'Compare every model',
    text: 'See the rule-based service and deployment recommendation, then all five monthly costs.',
    icon: GitCompareArrows,
  },
  {
    number: '03',
    title: 'Stress-test elasticity',
    text: 'Scrub through 24 hours and watch the one-hour scale-up delay create real SLA gaps.',
    icon: Activity,
  },
  {
    number: '04',
    title: 'Save and defend',
    text: 'Keep scenarios in your library and compare up to three side by side with your team.',
    icon: Bookmark,
  },
];

function SiteNav({ onNavigate }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 28);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`site-nav ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="container site-nav-inner">
        <Logo size={36} />
        <nav className="site-nav-links" aria-label="Landing page sections">
          <button type="button" onClick={() => onNavigate('platform')}>Platform</button>
          <button type="button" onClick={() => onNavigate('workflow')}>Workflow</button>
          <button type="button" onClick={() => onNavigate('pricing')}>Pricing logic</button>
          <Link to="/how-we-decide">How we decide</Link>
        </nav>
        <div className="site-nav-actions">
          <Link to="/dashboard" className="site-nav-ghost">Open dashboard</Link>
          <Link to="/estimator" className="btn btn-primary btn-sm">
            <Sparkles size={15} aria-hidden="true" />
            <span>Estimate workload</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <div className="footer-brand">
            <Logo size={40} />
            <p>Make smarter cloud decisions.</p>
            <span className="footer-tagline">Intelligence Above the Cloud.</span>
          </div>
          <div className="footer-cols">
            <div>
              <strong>Product</strong>
              <Link to="/dashboard">Dashboard</Link>
              <Link to="/estimator">Workload Estimator</Link>
              <Link to="/recommendations">Recommendations</Link>
            </div>
            <div>
              <strong>Intelligence</strong>
              <Link to="/cost-comparison">Cost Comparison</Link>
              <Link to="/elasticity">Elasticity Simulator</Link>
              <Link to="/how-we-decide">How We Decide</Link>
            </div>
            <div>
              <strong>Workspace</strong>
              <Link to="/scenarios">Saved Scenarios</Link>
              <Link to="/compare">Scenario Comparison</Link>
              <Link to="/about">About CloudWise</Link>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} CloudWise · ABES Cloud Hackathon 2026.</span>
          <span>Fictional ABES Cloud rate card. Educational simulation — no real cloud resources are provisioned or billed.</span>
        </div>
      </div>
    </footer>
  );
}

export default function LandingPage() {
  const isMobile = useIsMobile();
  const prefersReduced = usePrefersReducedMotion();
  const reduce = useReducedMotion() || prefersReduced;
  const { estimate, scenarios } = useApp();

  useEffect(() => {
    document.title = 'CloudWise — The Future of Cloud Decisions';
  }, []);

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  const { metrics, recommendation, costs, traffic } = estimate;
  const options = costs.options;
  const maxOption = Math.max(...options.map((option) => option.total), 1);
  const sparkPoints = traffic.factors.map((factor, index) => `${(index / 23) * 260},${64 - factor * 52}`).join(' ');
  const sparkArea = `0,68 ${sparkPoints} 260,68`;
  const sampleScenarios = scenarios.length
    ? scenarios.slice(0, 3).map((scenario) => ({
        name: scenario.name,
        meta: `${scenario.estimate.recommendation.serviceModel} · ${inrCompact(scenario.estimate.metrics.monthlyCost)}/mo`,
        saved: true,
      }))
    : [
        { name: 'Campus ERP · Core', meta: 'IaaS · Private · 720-hour model', saved: false },
        { name: 'Retail Launch · Starter', meta: 'SaaS · Public · small workload', saved: false },
        { name: 'Student Portal · Hybrid', meta: 'PaaS · Hybrid · campus data', saved: false },
      ];

  return (
    <div className="landing">
      <SiteNav onNavigate={scrollTo} />

      {/* ------------------------------------------------------------ Hero */}
      <section className="hero" id="top" aria-labelledby="hero-title">
        <div className="hero-canvas">
          <SceneBoundary
            fallback={
              <SceneFallback
                title="The 3D cloud needs WebGL"
                text="Your browser cannot show the 3D scene. Use the buttons below to open the full estimator; every feature still works."
              />
            }
          >
            <Suspense fallback={<SceneLoader label="Assembling the cloud" />}>
              <HeroScene compact={isMobile} reduced={reduce} />
            </Suspense>
          </SceneBoundary>
        </div>
        <div className="hero-shade" aria-hidden="true" />

        <div className="container hero-inner">
          <motion.div className="hero-copy" variants={heroContainer} initial="hidden" animate="show">
            <motion.span className="eyebrow hero-eyebrow" variants={heroItem}>
              <Sparkles size={14} aria-hidden="true" />
              Cloud intelligence, made clear
            </motion.span>

            <motion.h1 id="hero-title" variants={heroItem}>
              <span>The Future of</span>
              <span className="grad">Cloud Decisions.</span>
            </motion.h1>

            <motion.p className="hero-sub" variants={heroItem}>
              Analyze workloads, optimize infrastructure, predict cloud costs, and scale intelligently with CloudWise.
            </motion.p>

            <motion.div className="hero-actions" variants={heroItem}>
              <MagneticButton to="/estimator" size="lg" icon={Sparkles} iconAfter={ArrowRight}>
                Analyze Your Workload
              </MagneticButton>
              <MagneticButton variant="secondary" size="lg" icon={Compass} onClick={() => scrollTo('platform')}>
                Explore CloudWise
              </MagneticButton>
            </motion.div>

            <motion.div className="hero-proof" variants={heroItem}>
              <span><ShieldCheck size={15} aria-hidden="true" /> Rule-based, not guesswork</span>
              <span><Zap size={15} aria-hidden="true" /> Real-time recalculation</span>
              <span><IndianRupee size={15} aria-hidden="true" /> Built on the ABES Cloud rate card</span>
            </motion.div>
          </motion.div>
        </div>

        <motion.aside
          className="hero-hud glass"
          initial={reduce ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.75, duration: 0.7, ease: EASE }}
          aria-label="Simulation parameters"
        >
          <div className="hero-hud-head">
            <span>Simulation snapshot</span>
            <span className="hero-hud-live"><i /> Engine ready</span>
          </div>
          <div className="hero-hud-grid">
            <div><span>Target utilisation</span><strong>{Math.round(RATE_CARD.targetUtilization * 100)}%</strong></div>
            <div><span>Scale-up delay</span><strong>{RATE_CARD.scaleUpDelayHours} hour</strong></div>
            <div><span>Billing window</span><strong>{RATE_CARD.hoursPerMonth} h</strong></div>
            <div><span>Options compared</span><strong>{options.length} models</strong></div>
          </div>
        </motion.aside>

        <button type="button" className="hero-scroll" onClick={() => scrollTo('platform')}>
          <span>Scroll to explore</span>
          <ArrowDown size={15} aria-hidden="true" />
        </button>
      </section>

      {/* ------------------------------------------------------- Trust strip */}
      <section className="trust-strip" aria-label="Platform coverage">
        <div className="container trust-inner">
          <span className="trust-label">One platform across the whole cloud stack</span>
          <div className="trust-items">
            <span><Layers size={15} aria-hidden="true" /> IaaS · PaaS · SaaS</span>
            <span><Globe2 size={15} aria-hidden="true" /> Public · Private · Hybrid · Community</span>
            <span><Server size={15} aria-hidden="true" /> On-demand · Reserved · On-premise</span>
            <span><Activity size={15} aria-hidden="true" /> 24-hour elasticity · 1-hour delay</span>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------- Platform */}
      <section className="section landing-platform" id="platform">
        <div className="container">
          <SectionHeading
            eyebrow="One decision plane"
            title={<>From a messy workload to a <span className="grad-soft">clear decision.</span></>}
            subtitle="CloudWise connects the model choice, the monthly bill and the scaling behaviour into one explainable picture. No black box, no invented numbers."
          />

          <div className="bento-grid">
            <motion.article
              className="bento-card bento-wide glass"
              initial={reduce ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, ease: EASE }}
            >
              <div className="bento-head">
                <span className="bento-icon tone-blue"><Sparkles size={18} aria-hidden="true" /></span>
                <Pill tone="blue">Decision engine</Pill>
              </div>
              <h3>Rules you can inspect.</h3>
              <p>
                Two control answers and the traffic profile decide the service and deployment model. The same engine runs on screen and on the API.
              </p>
              <div className="decision-preview" aria-label="Current draft recommendation preview">
                <div className="decision-inputs">
                  <span className={estimate.workload.osControl ? 'is-on' : ''}>OS control · {estimate.workload.osControl ? 'Yes' : 'No'}</span>
                  <span className={estimate.workload.campusData ? 'is-on' : ''}>Campus data · {estimate.workload.campusData ? 'Yes' : 'No'}</span>
                  <span>{formatNumber(estimate.workload.peakRps)} req/s peak</span>
                </div>
                <span className="decision-arrow" aria-hidden="true"><ArrowRight size={17} /></span>
                <div className="decision-outputs">
                  <span className="decision-badge">{recommendation.serviceModel}</span>
                  <span className="decision-badge tone-violet">{recommendation.deploymentModel}</span>
                </div>
              </div>
              <Link to="/how-we-decide" className="text-link">
                Read the decision logic <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </motion.article>

            <motion.article
              className="bento-card glass"
              initial={reduce ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, delay: 0.06, ease: EASE }}
            >
              <div className="bento-head">
                <span className="bento-icon tone-cyan"><IndianRupee size={18} aria-hidden="true" /></span>
                <Pill tone="cyan">Cost intelligence</Pill>
              </div>
              <h3>Five honest bills.</h3>
              <p>Compute, storage and transfer are itemised for every option, using one fictional rate card.</p>
              <div className="live-cost-bars">
                {options.map((option) => (
                  <div className="land-bar-row" key={option.id}>
                    <span>{option.shortName}</span>
                    <div className="land-bar-track">
                      <motion.i
                        initial={reduce ? false : { width: 0 }}
                        whileInView={{ width: `${Math.max(4, (option.total / maxOption) * 100)}%` }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.9, ease: EASE, delay: 0.15 }}
                        style={{ background: option.id === costs.recommendedOptionId ? 'linear-gradient(90deg,#3b82f6,#22d3ee)' : undefined }}
                      />
                    </div>
                    <strong>{inrCompact(option.total)}</strong>
                  </div>
                ))}
              </div>
              <Link to="/cost-comparison" className="text-link">
                Compare all options <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </motion.article>

            <motion.article
              className="bento-card glass"
              initial={reduce ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
            >
              <div className="bento-head">
                <span className="bento-icon tone-violet"><Activity size={18} aria-hidden="true" /></span>
                <Pill tone="violet">Elasticity lab</Pill>
              </div>
              <h3>See the delay, not just the saving.</h3>
              <p>Fixed capacity wastes money. Elastic capacity saves it, but the one-hour scale-up delay can expose SLA gaps.</p>
              <div className="spark-wrap">
                <svg viewBox="0 0 260 72" role="img" aria-label="24-hour traffic shape for the current draft">
                  <defs>
                    <linearGradient id="landSpark" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#22d3ee" stopOpacity="0.34" />
                      <stop offset="1" stopColor="#22d3ee" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <polygon points={sparkArea} fill="url(#landSpark)" />
                  <polyline points={sparkPoints} fill="none" stroke="#22d3ee" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                </svg>
              </div>
              <div className="spark-stats">
                <div><span>Elasticity savings</span><strong>{inr(metrics.elasticitySavingsMonthly)}<small>/mo</small></strong></div>
                <div><span>SLA breach hours</span><strong>{metrics.slaBreachHours}<small> / 24h</small></strong></div>
              </div>
              <Link to="/elasticity" className="text-link">
                Open the simulator <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </motion.article>

            <motion.article
              className="bento-card glass"
              initial={reduce ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, delay: 0.08, ease: EASE }}
            >
              <div className="bento-head">
                <span className="bento-icon tone-blue"><Bookmark size={18} aria-hidden="true" /></span>
                <Pill tone="blue">Scenario memory</Pill>
              </div>
              <h3>Decisions that stay with you.</h3>
              <p>Save a workload once. Reopen the recommendation, compare up to three options, and keep the reasoning.</p>
              <div className="memory-stack">
                {sampleScenarios.map((scenario, index) => (
                  <div className="memory-row" key={scenario.name} style={{ transform: `translateX(${index * 8}px)` }}>
                    <span className="memory-dot" />
                    <div>
                      <strong>{scenario.name}</strong>
                      <span>{scenario.meta}</span>
                    </div>
                    {!scenario.saved && <em>sample</em>}
                  </div>
                ))}
              </div>
              <Link to="/scenarios" className="text-link">
                Open scenario library <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </motion.article>

            <motion.article
              className="bento-card bento-wide glass"
              initial={reduce ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, delay: 0.06, ease: EASE }}
            >
              <div className="bento-head">
                <span className="bento-icon tone-cyan"><Network size={18} aria-hidden="true" /></span>
                <Pill tone="cyan">Architecture lens</Pill>
              </div>
              <div className="bento-split">
                <div>
                  <h3>Your workload, drawn as a system.</h3>
                  <p>
                    Click any node in the interactive 3D topology to inspect its capacity, CPU use, RAM, hourly cost share, active instances and network load.
                  </p>
                  <MagneticButton to="/estimator" variant="secondary" size="sm" iconAfter={ArrowRight}>
                    Open the workload lab
                  </MagneticButton>
                </div>
                <div className="arch-chain" aria-hidden="true">
                  <span className="arch-node"><Network size={15} /> Load balancer</span>
                  <i />
                  <span className="arch-node"><Cpu size={15} /> App tier</span>
                  <i />
                  <span className="arch-node is-primary"><Server size={15} /> Compute</span>
                  <i />
                  <span className="arch-node"><Database size={15} /> Database</span>
                  <span className="arch-node arch-branch"><Cloud size={15} /> Storage</span>
                </div>
              </div>
            </motion.article>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------- Workflow */}
      <section className="section landing-workflow" id="workflow">
        <div className="container">
          <SectionHeading
            center
            eyebrow="Four calm steps"
            title={<>Built for the way you actually decide.</>}
            subtitle="Start with a rough guess. CloudWise makes every assumption visible, so you can change one input and see exactly what moves."
          />
          <div className="workflow-grid">
            {WORKFLOW.map((step, index) => {
              const Icon = step.icon;
              return (
                <motion.article
                  key={step.number}
                  className="workflow-card glass"
                  initial={reduce ? false : { opacity: 0, y: 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.55, delay: index * 0.08, ease: EASE }}
                >
                  <div className="workflow-top">
                    <span className="workflow-number">{step.number}</span>
                    <span className="workflow-icon"><Icon size={19} aria-hidden="true" /></span>
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </motion.article>
              );
            })}
          </div>
          <div className="workflow-cta">
            <MagneticButton to="/estimator" icon={Sparkles} iconAfter={ArrowRight}>
              Try it with your workload
            </MagneticButton>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------- Pricing logic */}
      <section className="section landing-decisions" id="pricing">
        <div className="container decisions-layout">
          <div className="decisions-copy">
            <SectionHeading
              eyebrow="The math is open"
              title={<>No magic numbers. <span className="grad-soft">Just clear rules.</span></>}
              subtitle="CloudWise uses the fictional ABES Cloud rate card and the same deterministic formulas in every chart, table and API response."
            />
            <div className="rule-grid">
              <div className="rule-card glass">
                <strong>70%</strong>
                <span>Target utilisation</span>
                <p>Required instances = max(1, ceil(RPS ÷ (capacity × 0.70))).</p>
              </div>
              <div className="rule-card glass">
                <strong>1 hour</strong>
                <span>Scale-up delay</span>
                <p>New instances requested at hour h become active at h + 1.</p>
              </div>
              <div className="rule-card glass">
                <strong>40%</strong>
                <span>Reserved discount</span>
                <p>Reserved IaaS is billed for all 720 hours at the peak requirement.</p>
              </div>
              <div className="rule-card glass">
                <strong>₹0</strong>
                <span>Real cloud spend</span>
                <p>This is an educational simulator. No resources are provisioned.</p>
              </div>
            </div>
            <Link to="/how-we-decide" className="text-link">
              Read every rule and formula <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <motion.div
            className="rate-panel glass"
            initial={reduce ? false : { opacity: 0, y: 26, rotateX: 4 }}
            whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.7, ease: EASE }}
          >
            <div className="rate-panel-head">
              <div>
                <span className="eyebrow">Live from your draft</span>
                <h3>Monthly bill preview</h3>
              </div>
              <Pill tone="cyan">{traffic.templateName}</Pill>
            </div>
            <div className="rate-panel-rows">
              {options.map((option) => (
                <div className="rate-row" key={option.id}>
                  <div className="rate-row-top">
                    <span>{option.name}</span>
                    <strong>{inr(option.total)}</strong>
                  </div>
                  <div className="rate-row-track">
                    <motion.i
                      initial={reduce ? false : { width: 0 }}
                      whileInView={{ width: `${Math.max(3, (option.total / maxOption) * 100)}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.95, ease: EASE, delay: 0.1 }}
                      className={option.id === costs.recommendedOptionId ? 'is-recommended' : ''}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="rate-panel-foot">
              <CheckCircle2 size={15} aria-hidden="true" />
              <span>
                Recommended: <strong>{recommendation.serviceModel} · {recommendation.deploymentModel}</strong> at {inr(metrics.monthlyCost)}/month
              </span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- CTA */}
      <section className="section landing-cta-section">
        <div className="container">
          <motion.div
            className="cta-band"
            initial={reduce ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.65, ease: EASE }}
          >
            <div className="cta-glow" aria-hidden="true" />
            <span className="eyebrow"><Cloud size={14} aria-hidden="true" /> Intelligence Above the Cloud.</span>
            <h2>Make smarter cloud decisions.</h2>
            <p>Start with the workload you already have. CloudWise will show the model, the money and the risk.</p>
            <div className="cta-actions">
              <MagneticButton to="/estimator" size="lg" icon={Sparkles} iconAfter={ArrowRight}>
                Analyze Your Workload
              </MagneticButton>
              <MagneticButton to="/dashboard" variant="secondary" size="lg" icon={Layers}>
                Open the dashboard
              </MagneticButton>
            </div>
          </motion.div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
