import { useId } from 'react';
import { Link } from 'react-router-dom';

export default function Logo({ size = 36, compact = false, asLink = true, className = '' }) {
  const rawId = useId();
  const id = rawId.replace(/:/g, '');
  const Wrapper = asLink ? Link : 'div';
  const wrapperProps = asLink ? { to: '/', 'aria-label': 'CloudWise home' } : {};

  return (
    <Wrapper className={`logo ${className}`} {...wrapperProps}>
      <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="logo-mark">
        <defs>
          <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#1d4ed8" />
            <stop offset="0.55" stopColor="#0b1120" />
            <stop offset="1" stopColor="#083344" />
          </linearGradient>
          <linearGradient id={`${id}-stroke`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f8fafc" />
            <stop offset="0.55" stopColor="#7dd3fc" />
            <stop offset="1" stopColor="#22d3ee" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="44" height="44" rx="14" fill={`url(#${id}-bg)`} />
        <rect x="2.75" y="2.75" width="42.5" height="42.5" rx="13.25" fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="1.5" />
        <path
          d="M14.5 31.5h19.2a6.8 6.8 0 0 0 1.3-13.5A10.6 10.6 0 0 0 14.7 19.2a6.2 6.2 0 0 0-.2 12.3Z"
          fill="none"
          stroke={`url(#${id}-stroke)`}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M18 26.2 24 21.5l6 4.7M24 21.5v7" fill="none" stroke="#22d3ee" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="18" cy="26.2" r="2" fill="#f8fafc" />
        <circle cx="30" cy="26.2" r="2" fill="#f8fafc" />
        <circle cx="24" cy="21.5" r="2.2" fill="#22d3ee" />
      </svg>
      {!compact && (
        <span className="logo-word">
          Cloud<span>Wise</span>
          <i className="logo-dot" aria-hidden="true" />
        </span>
      )}
    </Wrapper>
  );
}
