import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { Grid, RoundedBox } from '@react-three/drei';
import { ServerRack } from './ServerRack.jsx';
import FlowParticles from './FlowParticles.jsx';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function PreviewWorld({ estimate, compact, reduced }) {
  const peakInstances = estimate.metrics.requiredInstancesPeak;
  const activeCount = Math.min(8, peakInstances);

  const layout = useMemo(() => {
    const positions = [];
    if (compact) {
      const cols = 2;
      const rows = 4;
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          positions.push({
            x: (col - (cols - 1) / 2) * 1.12,
            z: ((rows - 1) / 2 - row) * 1.18,
          });
        }
      }
      return {
        positions,
        platform: [3.55, 5.9],
        camera: [0, 6.2, 11.0],
        target: [0, 0.55, 0],
      };
    }
    const cols = 4;
    const rows = 2;
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        positions.push({
          x: (col - (cols - 1) / 2) * 1.08,
          z: row === 0 ? 0.82 : -0.9,
        });
      }
    }
    return {
      positions,
      platform: [5.15, 3.55],
      camera: [0, 3.65, 8.1],
      target: [0, 0.65, -0.05],
    };
  }, [compact]);

  const trafficRatio = clamp(0.1 + Math.log10(estimate.traffic.peakRps + 1) / 4.2, 0.08, 1);
  const isElasticRisk = estimate.elasticity.iaas.slaBreachHours > 0;

  return (
    <>
      <fog attach="fog" args={['#030712', compact ? 14 : 10, compact ? 28 : 22]} />
      <ambientLight intensity={0.55} color="#93c5fd" />
      <hemisphereLight args={['#60a5fa', '#050a16', 0.7]} />
      <directionalLight position={[4, 8, 5]} intensity={2.1} color="#dbeafe" />
      <pointLight position={[-3.4, 2.2, 2.6]} intensity={20} distance={13} decay={2} color="#3b82f6" />
      <pointLight position={[3.8, 1.8, 0.8]} intensity={14} distance={12} decay={2} color="#22d3ee" />
      <pointLight position={[0, 2.8, 3.2]} intensity={13} distance={11} decay={2} color="#8b5cf6" />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[26, 26]} />
        <meshStandardMaterial color="#050b18" metalness={0.5} roughness={0.45} />
      </mesh>
      <Grid
        position={[0, 0.002, 0]}
        args={[24, 24]}
        cellSize={0.55}
        sectionSize={2.2}
        cellColor="#152845"
        sectionColor="#1d4ed8"
        cellThickness={0.55}
        sectionThickness={0.7}
        fadeDistance={compact ? 20 : 15}
        fadeStrength={1.7}
      />

      <RoundedBox
        args={[layout.platform[0], 0.14, layout.platform[1]]}
        radius={0.09}
        smoothness={3}
        position={[0, -0.07, 0]}
      >
        <meshStandardMaterial color="#0a1529" metalness={0.84} roughness={0.3} />
      </RoundedBox>

      <mesh position={[0, -0.012, layout.platform[1] / 2 - 0.02]}>
        <boxGeometry args={[layout.platform[0] - 0.45, 0.022, 0.025]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.8} toneMapped={false} />
      </mesh>

      {layout.positions.map((slot, index) => (
        <ServerRack
          key={index}
          position={[slot.x, 0.02, slot.z]}
          scale={compact ? 0.88 : 0.98}
          blades={4}
          active={index < activeCount}
          glow
        />
      ))}

      <FlowParticles
        targets={layout.positions}
        count={compact ? 34 : 64}
        ratio={trafficRatio}
        alert={isElasticRisk}
        compact={compact}
        reduced={reduced}
        size={0.08}
      />
    </>
  );
}

export default function WorkloadPreviewScene({ estimate, compact = false, reduced = false }) {
  if (!estimate) return null;
  const cameraPosition = compact ? [0, 6.2, 11.0] : [0, 3.65, 8.1];
  return (
    <Canvas
      className="scene-canvas"
      dpr={compact ? [1, 1.25] : [1, 1.6]}
      camera={{ position: cameraPosition, fov: 40, near: 0.1, far: 55 }}
      gl={{ antialias: !compact, alpha: true, powerPreference: 'high-performance' }}
    >
      <PreviewWorld estimate={estimate} compact={compact} reduced={reduced} />
    </Canvas>
  );
}
