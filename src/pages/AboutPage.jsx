import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Cloud,
  Code2,
  Cpu,
  Database,
  Feather,
  Globe2,
  Layers,
  Server,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { GlassCard, MagneticButton, PageHeader, Pill, SectionHeading } from '../components/ui.jsx';

const LAYERS = [
  {
    icon: Cpu,
    title: 'One shared rule engine',
    file: 'shared/engine.js · shared/rateCard.js',
    english:
      'One file calculates the recommendation, the five monthly costs and the 24-hour scaling simulation. The website and the API call this same file, so their numbers cannot drift apart.',
    hinglish:
      'Ek hi engine website aur API dono mein chalta hai. Isliye screen par aur server par numbers hamesha same rehte hain.',
    tone: 'blue',
  },
  {
    icon: Server,
    title: 'Express REST API',
    file: 'server/index.js',
    english:
      'The API checks every input, runs the engine, saves scenarios and exposes /health. Bad input gets a clear 400 error with field-level details.',
    hinglish:
      'Server input ko check karta hai, calculation chalata hai aur scenario save karta hai. Galat input par saaf error message milta hai.',
    tone: 'cyan',
  },
  {
    icon: Database,
    title: 'MongoDB Atlas + local fallback',
    file: 'server/db.js',
    english:
      'When MONGODB_URI is set, saved scenarios live in a free MongoDB Atlas cluster. Without it, a local JSON file keeps the app usable for class demos and offline work.',
    hinglish:
      'Atlas ka connection string ho to data cloud mein rehta hai. Na ho to local JSON file mein — app tab bhi kaam karta hai.',
    tone: 'violet',
  },
  {
    icon: Code2,
    title: 'React interface with lazy 3D',
    file: 'src/pages · src/three · src/components',
    english:
      'React and Vite render the ten pages. Three.js scenes load only on demand, pause when off screen, lower quality on phones and fall back to readable data when WebGL is missing.',
    hinglish:
      'Dashboard aur 3D React se bane hain. 3D scenes sirf zaroorat par load hote hain, phone par halke hote hain aur WebGL na ho to data phir bhi dikhta hai.',
    tone: 'sky',
  },
];

const PRINCIPLES = [
  { icon: ShieldCheck, title: 'Function first', text: 'Every calculation is verified before any visual effect is added. The 3D scenes show real engine output, not decoration.' },
  { icon: Sparkles, title: 'Explainable by default', text: 'Each recommendation lists the rules that fired. Each saving reports the breach hours behind it.' },
  { icon: Feather, title: 'Fast on normal laptops', text: 'Procedural geometry, capped pixel ratio, fewer particles on mobile, lazy chunks and no paid assets.' },
  { icon: Globe2, title: 'Free to run', text: 'Vercel Hobby, Render free web service and MongoDB Atlas free tier. No paid APIs are required, and optional AI is not needed.' },
];

export default function AboutPage() {
  return (
    <div className="page about-page">
      <PageHeader
        eyebrow="About CloudWise"
        title={<>Make smarter <span className="grad-soft">cloud decisions.</span></>}
        description="CloudWise is a cloud service model advisor, cost estimator, infrastructure comparison platform and elasticity simulator, built as one clear product for the ABES Cloud Hackathon 2026."
      />

      <GlassCard className="about-hero" hover={false}>
        <div className="about-hero-copy">
          <Pill tone="cyan" icon={Cloud}>Intelligence Above the Cloud.</Pill>
          <h2>Cloud decisions should feel clear, not mysterious.</h2>
          <p>
            Teams often choose a cloud model from habit, a sales call or a spreadsheet nobody can explain later. CloudWise turns that decision into something visible: the rules that chose the model, the rupees behind the bill, and the scaling risk hidden in the traffic curve.
          </p>
          <p>
            It is an educational simulator built on a fictional provider, ABES Cloud. No real servers are created and no real money is billed.
          </p>
          <div className="about-actions">
            <MagneticButton to="/estimator" icon={Sparkles} iconAfter={ArrowRight}>Analyze your workload</MagneticButton>
            <MagneticButton to="/how-we-decide" variant="secondary" icon={ShieldCheck}>Read the rulebook</MagneticButton>
          </div>
        </div>

        <div className="about-visual" aria-hidden="true">
          <div className="about-orbit orbit-a" />
          <div className="about-orbit orbit-b" />
          <div className="about-orbit orbit-c" />
          <div className="about-logo-core"><Logo size={82} compact asLink={false} /></div>
          <span className="about-sat sat-one"><Layers size={16} /></span>
          <span className="about-sat sat-two"><Database size={16} /></span>
          <span className="about-sat sat-three"><Server size={16} /></span>
          <span className="about-sat sat-four"><Cloud size={16} /></span>
        </div>
      </GlassCard>

      {/* What it is / is not */}
      <div className="about-two-col">
        <GlassCard className="about-list-card" delay={0.02}>
          <span className="about-card-icon tone-green"><ShieldCheck size={18} aria-hidden="true" /></span>
          <h3>What CloudWise is</h3>
          <ul>
            <li>A rule-based advisor for IaaS, PaaS and SaaS</li>
            <li>A deployment advisor for Public, Private, Hybrid and Community cloud</li>
            <li>A cost comparison for five infrastructure options in INR</li>
            <li>A 24-hour elasticity simulator with an honest one-hour scale-up delay</li>
            <li>A saved scenario library with side-by-side comparison</li>
          </ul>
        </GlassCard>
        <GlassCard className="about-list-card" delay={0.05}>
          <span className="about-card-icon tone-amber"><Feather size={18} aria-hidden="true" /></span>
          <h3>What CloudWise is not</h3>
          <ul>
            <li>Not a real cloud provider or provisioning console</li>
            <li>Not a live price feed from AWS, Azure or Google Cloud</li>
            <li>Not a billing system — nothing is charged</li>
            <li>Not an AI guesser — the same input always gives the same answer</li>
            <li>Not a replacement for a security, legal or procurement review</li>
          </ul>
        </GlassCard>
      </div>

      {/* Architecture layers */}
      <section className="about-section">
        <SectionHeading
          eyebrow="Built in layers"
          title="Simple pieces, connected cleanly."
          subtitle="Each major component has one job. That keeps the project easy to understand, test and change during a 48-hour hackathon."
        />
        <div className="about-layers">
          {LAYERS.map((layer, index) => {
            const Icon = layer.icon;
            return (
              <GlassCard key={layer.title} className={`about-layer tone-${layer.tone}`} delay={index * 0.05}>
                <div className="about-layer-head">
                  <span className={`about-layer-icon tone-${layer.tone}`}><Icon size={19} aria-hidden="true" /></span>
                  <span className="about-layer-number">0{index + 1}</span>
                </div>
                <h3>{layer.title}</h3>
                <code>{layer.file}</code>
                <p>{layer.english}</p>
                <div className="hinglish">
                  <strong>Hinglish mein:</strong> {layer.hinglish}
                </div>
              </GlassCard>
            );
          })}
        </div>
      </section>

      {/* Principles */}
      <section className="about-section">
        <SectionHeading
          center
          eyebrow="Product principles"
          title="Premium visuals, without hiding the engineering."
        />
        <div className="about-principles">
          {PRINCIPLES.map((principle, index) => {
            const Icon = principle.icon;
            return (
              <GlassCard key={principle.title} className="about-principle" delay={index * 0.05}>
                <span className="about-principle-icon"><Icon size={19} aria-hidden="true" /></span>
                <h3>{principle.title}</h3>
                <p>{principle.text}</p>
              </GlassCard>
            );
          })}
        </div>
      </section>

      {/* Honest limits */}
      <GlassCard className="about-limits" hover={false}>
        <div>
          <span className="eyebrow">Honest limits</span>
          <h3>Where the simulation stops</h3>
          <p>
            ABES Cloud is fictional. Rates are fixed constants, not live provider prices. The 3D scenes are simplified models of an architecture, not a network emulator. On phones, the scenes use fewer particles and no orbit controls in the compact previews. When WebGL is missing, every scene is replaced by a readable fallback and the full app still works.
          </p>
        </div>
        <div className="about-stack">
          <Pill tone="blue">React 18</Pill>
          <Pill tone="cyan">Vite 5</Pill>
          <Pill tone="violet">Three.js · R3F · Drei</Pill>
          <Pill tone="green">Framer Motion</Pill>
          <Pill tone="sky">Recharts</Pill>
          <Pill tone="slate">Express · Mongoose</Pill>
          <Pill tone="amber">MongoDB Atlas</Pill>
        </div>
      </GlassCard>

      <div className="about-cta">
        <MagneticButton to="/dashboard" iconAfter={ArrowRight}>Open the dashboard</MagneticButton>
        <Link to="/how-we-decide" className="text-link">Read how every number is calculated <ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
    </div>
  );
}
