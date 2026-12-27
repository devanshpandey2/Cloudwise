import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { formatNumber } from '../lib/format.js';

const EASE = [0.22, 1, 0.36, 1];

export function MagneticButton({
  children,
  to,
  href,
  onClick,
  type = 'button',
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconAfter: IconAfter,
  className = '',
  disabled = false,
  ariaLabel,
  ...rest
}) {
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 240, damping: 20, mass: 0.35 });
  const springY = useSpring(y, { stiffness: 240, damping: 20, mass: 0.35 });

  const handleMove = (event) => {
    if (reduce || disabled) return;
    const rect = event.currentTarget.getBoundingClientRect();
    x.set(((event.clientX - (rect.left + rect.width / 2)) / rect.width) * 14);
    y.set(((event.clientY - (rect.top + rect.height / 2)) / rect.height) * 10);
  };
  const reset = () => {
    x.set(0);
    y.set(0);
  };

  const classes = `btn btn-${variant} btn-${size} ${className}`.trim();
  const iconSize = size === 'sm' ? 15 : 17;
  const content = (
    <>
      {Icon && <Icon size={iconSize} aria-hidden="true" />}
      <span>{children}</span>
      {IconAfter && <IconAfter size={iconSize} aria-hidden="true" />}
    </>
  );

  let control;
  if (to) {
    control = (
      <Link to={to} className={classes} onClick={onClick} aria-label={ariaLabel} {...rest}>
        {content}
      </Link>
    );
  } else if (href) {
    control = (
      <a href={href} className={classes} onClick={onClick} aria-label={ariaLabel} {...rest}>
        {content}
      </a>
    );
  } else {
    control = (
      <button type={type} className={classes} onClick={onClick} disabled={disabled} aria-label={ariaLabel} {...rest}>
        {content}
      </button>
    );
  }

  return (
    <motion.div className="magnetic" style={{ x: springX, y: springY }} onMouseMove={handleMove} onMouseLeave={reset}>
      {control}
    </motion.div>
  );
}

export function GlassCard({ children, className = '', delay = 0, hover = true, ...rest }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={`glass ${hover ? 'glass-hover' : ''} ${className}`.trim()}
      initial={reduce ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.55, delay, ease: EASE }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedNumber({ value, format = (number) => formatNumber(number), duration = 800, className = '' }) {
  const reduce = useReducedMotion();
  const target = Number.isFinite(Number(value)) ? Number(value) : 0;
  const [display, setDisplay] = useState(reduce ? target : 0);
  const displayRef = useRef(reduce ? target : 0);

  useEffect(() => {
    if (reduce) {
      displayRef.current = target;
      setDisplay(target);
      return undefined;
    }
    const from = displayRef.current;
    const difference = target - from;
    if (Math.abs(difference) < 1e-9) {
      setDisplay(target);
      return undefined;
    }
    let frame;
    const started = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = from + difference * eased;
      displayRef.current = current;
      setDisplay(current);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else displayRef.current = target;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, reduce]);

  return <span className={className}>{format(display)}</span>;
}

export function Pill({ children, tone = 'info', icon: Icon, className = '' }) {
  return (
    <span className={`pill pill-${tone} ${className}`.trim()}>
      {Icon && <Icon size={13} aria-hidden="true" />}
      <span>{children}</span>
    </span>
  );
}

export function SectionHeading({ eyebrow, title, subtitle, center = false, className = '' }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={`section-heading ${center ? 'is-center' : ''} ${className}`.trim()}
      initial={reduce ? false : { opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.6, ease: EASE }}
    >
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h2>{title}</h2>
      {subtitle && <p>{subtitle}</p>}
    </motion.div>
  );
}

export function PageHeader({ eyebrow, title, description, actions, children }) {
  const reduce = useReducedMotion();
  return (
    <header className="page-head">
      <motion.div
        className="page-head-copy"
        initial={reduce ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE }}
      >
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
        {children}
      </motion.div>
      {actions && (
        <motion.div
          className="page-head-actions"
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08, ease: EASE }}
        >
          {actions}
        </motion.div>
      )}
    </header>
  );
}

export function ChartTooltip({ active, payload, label, formatter }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      {label !== undefined && label !== null && <p className="chart-tooltip-label">{label}</p>}
      {payload.map((entry) => {
        const color = entry.color || entry.fill || entry.payload?.fill || '#22d3ee';
        const formatted = formatter ? formatter(entry.value, entry.name, entry) : entry.value;
        return (
          <div className="chart-tooltip-row" key={`${entry.dataKey || entry.name}-${entry.value}`}>
            <span className="chart-tooltip-dot" style={{ background: color }} />
            <span>{entry.name}</span>
            <strong>{formatted}</strong>
          </div>
        );
      })}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, children, compact = false }) {
  return (
    <div className={`empty-state ${compact ? 'is-compact' : ''}`.trim()}>
      {Icon && (
        <div className="empty-icon">
          <Icon size={26} aria-hidden="true" />
        </div>
      )}
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children && <div className="empty-actions">{children}</div>}
    </div>
  );
}

export function SkeletonBlock({ height = 20, width = '100%', radius = 8, className = '' }) {
  return <span className={`skeleton ${className}`.trim()} style={{ height, width, borderRadius: radius }} aria-hidden="true" />;
}

export function ToastStack({ toasts, onDismiss }) {
  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const Icon = toast.tone === 'success' ? CheckCircle2 : toast.tone === 'error' ? XCircle : toast.tone === 'warning' ? AlertTriangle : Info;
          return (
            <motion.div
              key={toast.id}
              className={`toast toast-${toast.tone}`}
              initial={{ opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.24, ease: EASE }}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{toast.message}</span>
              <button type="button" onClick={() => onDismiss(toast.id)} aria-label="Dismiss notification">
                <X size={15} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

export function MiniBar({ value, max = 100, tone = 'blue', label }) {
  const width = Math.max(2, Math.min(100, (value / (max || 1)) * 100));
  return (
    <div className="mini-bar" aria-label={label}>
      <span className={`mini-bar-fill tone-${tone}`} style={{ width: `${width}%` }} />
    </div>
  );
}
