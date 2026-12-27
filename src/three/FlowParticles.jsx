import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function makeDotTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(24, 24, 0, 24, 24, 24);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.28, 'rgba(255,255,255,0.9)');
  gradient.addColorStop(0.62, 'rgba(255,255,255,0.25)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 48, 48);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function seeded(seedValue) {
  let seed = seedValue;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/**
 * Glowing data packets that fall from the viewer side into rack positions.
 * Count and speed follow the current traffic ratio. This is a visualisation, not a network model.
 */
export default function FlowParticles({
  targets,
  count = 90,
  ratio = 0.5,
  alert = false,
  compact = false,
  reduced = false,
  size = 0.075,
}) {
  const material = useRef();
  const sprite = useMemo(makeDotTexture, []);
  const positions = useMemo(() => new Float32Array(count * 3), [count]);
  const meta = useMemo(() => {
    const random = seeded(137);
    return Array.from({ length: count }, () => ({
      targetFraction: random(),
      jitter: (random() - 0.5) * 0.42,
      sway: (random() - 0.5) * 0.55,
      height: random() * 0.95,
      depth: random() * 1.15,
      phase: random(),
      speed: 0.65 + random() * 0.7,
    }));
  }, [count]);

  const geometry = useRef();

  useFrame(({ clock }, delta) => {
    const time = reduced ? 0 : clock.elapsedTime;
    const safeRatio = Math.max(0.04, Math.min(1, ratio || 0.04));
    const activeCount = Math.max(4, Math.min(count, Math.round(count * (0.16 + safeRatio * 0.84))));
    if (geometry.current) geometry.current.setDrawRange(0, activeCount);

    if (targets?.length) {
      for (let index = 0; index < activeCount; index += 1) {
        const particle = meta[index];
        const target = targets[Math.min(targets.length - 1, Math.floor(particle.targetFraction * targets.length))];
        const progress = ((time * particle.speed * (0.35 + safeRatio * 1.55) + particle.phase) % 1 + 1) % 1;
        const targetX = target.x + particle.jitter;
        const startX = targetX * 1.22 + particle.sway;
        const startY = 2.0 + particle.height;
        const startZ = 3.85 + particle.depth;
        positions[index * 3] = startX + (targetX - startX) * progress + Math.sin(progress * Math.PI * 2.2 + particle.sway * 3) * 0.09;
        positions[index * 3 + 1] = startY + (0.86 + particle.height * 0.22 - startY) * Math.pow(progress, 1.2);
        positions[index * 3 + 2] = startZ + (target.z + 0.58 - startZ) * progress;
      }
      if (geometry.current) geometry.current.attributes.position.needsUpdate = true;
    }

    if (material.current) {
      const targetColor = alert ? '#fb923c' : '#4de3f5';
      material.current.color.lerp(new THREE.Color(targetColor), Math.min(1, delta * 4));
      material.current.opacity = 0.65 + safeRatio * 0.3;
    }
  });

  return (
    <points frustumCulled={false}>
      <bufferGeometry ref={geometry}>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial
        ref={material}
        map={sprite}
        color="#4de3f5"
        size={compact ? size * 1.12 : size}
        sizeAttenuation
        transparent
        opacity={0.85}
        depthWrite={false}
        alphaTest={0.01}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
}
