import { Component } from 'react';
import { AlertTriangle } from 'lucide-react';

let cachedSupport;

export function webglSupported() {
  if (typeof cachedSupport !== 'undefined') return cachedSupport;
  try {
    const canvas = document.createElement('canvas');
    cachedSupport = Boolean(
      window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    cachedSupport = false;
  }
  return cachedSupport;
}

class SceneErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.warn('[CloudWise 3D] Scene disabled:', error?.message || error);
  }

  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

export function SceneBoundary({ children, fallback }) {
  if (!webglSupported()) return fallback;
  return <SceneErrorBoundary fallback={fallback}>{children}</SceneErrorBoundary>;
}

export function SceneFallback({
  title = '3D view unavailable',
  text = 'WebGL is not available on this device. The numbers, charts and controls still work.',
  compact = false,
}) {
  return (
    <div className={`scene-fallback ${compact ? 'is-compact' : ''}`} role="status">
      <div className="fallback-cloud" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="fallback-copy">
        <AlertTriangle size={15} />
        <strong>{title}</strong>
        {!compact && <p>{text}</p>}
      </div>
    </div>
  );
}

export function SceneLoader({ label = 'Loading 3D scene' }) {
  return (
    <div className="scene-loader" role="status" aria-live="polite">
      <span className="scene-loader-ring" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
