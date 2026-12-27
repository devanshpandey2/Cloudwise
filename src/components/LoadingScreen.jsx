import { motion } from 'framer-motion';
import Logo from './Logo.jsx';

const PARTICLES = Array.from({ length: 14 }, (_, index) => ({
  id: index,
  left: `${8 + ((index * 37) % 84)}%`,
  top: `${12 + ((index * 53) % 72)}%`,
  delay: `${(index % 7) * 0.35}s`,
  duration: `${4 + (index % 5) * 0.7}s`,
  size: 3 + (index % 4) * 2,
}));

export default function LoadingScreen({ progress }) {
  return (
    <motion.div
      className="boot-screen"
      role="status"
      aria-label="Loading CloudWise"
      exit={{ opacity: 0, filter: 'blur(10px)' }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="boot-aurora" aria-hidden="true" />
      <div className="boot-particles" aria-hidden="true">
        {PARTICLES.map((particle) => (
          <span
            key={particle.id}
            style={{
              left: particle.left,
              top: particle.top,
              width: particle.size,
              height: particle.size,
              animationDelay: particle.delay,
              animationDuration: particle.duration,
            }}
          />
        ))}
      </div>

      <div className="boot-core">
        <div className="boot-logo">
          <span className="boot-ring boot-ring-one" aria-hidden="true" />
          <span className="boot-ring boot-ring-two" aria-hidden="true" />
          <Logo size={66} compact asLink={false} />
        </div>
        <p className="boot-brand">CloudWise</p>
        <p className="boot-text">Initializing Cloud Intelligence</p>

        <div className="boot-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(progress)}>
          <motion.span
            className="boot-progress-fill"
            animate={{ width: `${Math.max(4, Math.min(100, progress))}%` }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
          />
        </div>
        <div className="boot-meta">
          <span>Rule engine · 24-hour horizon</span>
          <span>{Math.round(progress)}%</span>
        </div>
      </div>
    </motion.div>
  );
}
