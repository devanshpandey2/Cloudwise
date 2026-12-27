import { useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Grid, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { ServerRack, GhostRack } from './ServerRack.jsx';
import FlowParticles from './FlowParticles.jsx';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function OrbitArc({ radius, color, opacity, speed, y = 0.06, tilt = 0 }) {
  const ref = useMemo(() => ({ current: null }), []);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.z += delta * speed;
  });
  return (
    <group position={[0, y, -0.05]} rotation={[tilt, 0, 0]}>
      <group ref={ref} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh>
          <torusGeometry args={[radius, 0.012, 6, 120, Math.PI * 1.25]} />
          <meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

function SceneContent({ estimate, hour, compact, reduced }) {
  const simulation = estimate.elasticity.iaas;
  const row = simulation.rows[clamp(hour, 0, 23)] || simulation.rows[0];
  const peakRequired = simulation.peakRequired;
  const slotCount = peakRequired <= 6 ? 6 : 12;

  const layout = useMemo(() => {
    const positions = [];
    if (compact) {
      const cols = 3;
      const rows = slotCount === 6 ? 2 : 4;
      for (let rowIndex = 0; rowIndex < rows; rowIndex += 1) {
        for (let col = 0; col < cols; col += 1) {
          positions.push({
            x: (col - (cols - 1) / 2) * 1.08,
            z: ((rows - 1) / 2 - rowIndex) * 1.2,
          });
        }
      }
      return {
        positions,
        cols,
        rows,
        platform: [4.15, Math.max(3.4, rows * 1.2 + 0.95)],
        centerZ: 0,
        camera: [0, 6.3, 11.6],
        target: [0, 0.55, -0.05],
      };
    }

    const cols = slotCount === 6 ? 3 : 6;
    for (let rowIndex = 0; rowIndex < 2; rowIndex += 1) {
      for (let col = 0; col < cols; col += 1) {
        positions.push({
          x: (col - (cols - 1) / 2) * 1.08,
          z: rowIndex === 0 ? 0.9 : -0.95,
        });
      }
    }
    return {
      positions,
      cols,
      rows: 2,
      platform: [cols * 1.08 + 0.95, 3.7],
      centerZ: -0.02,
      camera: [0, 3.75, 8.35],
      target: [0, 0.65, -0.05],
    };
  }, [compact, slotCount]);

  const counts = useMemo(() => {
    // Use the selected hour counts, never a decorative random pattern.
    const actual = Math.min(row.actual, slotCount);
    const required = Math.min(row.required, slotCount);
    const alert = row.actual < row.required;
    return { actual, required, alert };
  }, [row.actual, row.required, slotCount]);

  const trafficRatio = clamp(row.rps / Math.max(1, estimate.traffic.peakRps), 0.04, 1);

  return (
    <>
      <fog attach="fog" args={['#030712', compact ? 14 : 11, compact ? 30 : 24]} />
      <ambientLight intensity={0.5} color="#93c5fd" />
      <hemisphereLight args={['#60a5fa', '#050a16', 0.65]} />
      <directionalLight
        position={[5, 9, 4.5]}
        intensity={2}
        color="#dbeafe"
        castShadow={!compact}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0004}
      />
      <pointLight position={[compact ? -1 : -4.2, 2.2, 2.5]} intensity={22} distance={14} decay={2} color="#3b82f6" />
      <pointLight position={[compact ? 1 : 4.2, 1.6, 0.4]} intensity={14} distance={12} decay={2} color="#8b5cf6" />
      <pointLight position={[0, 2.8, 3.5]} intensity={16} distance={12} decay={2} color="#22d3ee" />

      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color="#050b18" metalness={0.55} roughness={0.42} />
      </mesh>
      <Grid
        position={[0, 0.002, 0]}
        args={[26, 26]}
        cellSize={0.55}
        sectionSize={2.2}
        cellColor="#152845"
        sectionColor="#1d4ed8"
        cellThickness={0.55}
        sectionThickness={0.75}
        fadeDistance={compact ? 22 : 17}
        fadeStrength={1.6}
      />

      {/* Metallic platform */}
      <RoundedBox
        args={[layout.platform[0], 0.14, layout.platform[1]]}
        radius={0.09}
        smoothness={3}
        position={[0, -0.07, layout.centerZ]}
        receiveShadow
        castShadow={!compact}
      >
        <meshStandardMaterial color="#0a1529" metalness={0.84} roughness={0.28} />
      </RoundedBox>

      {/* Platform edge light */}
      <mesh position={[0, -0.015, layout.centerZ + layout.platform[1] / 2 - 0.02]}>
        <boxGeometry args={[layout.platform[0] - 0.5, 0.022, 0.025]} />
        <meshBasicMaterial color={counts.alert ? '#fb923c' : '#22d3ee'} transparent opacity={0.8} toneMapped={false} />
      </mesh>

      <OrbitArc
        radius={layout.platform[0] / 2 + 0.35}
        color={counts.alert ? '#fb923c' : '#22d3ee'}
        opacity={0.38}
        speed={0.12}
      />
      <OrbitArc
        radius={layout.platform[0] / 2 + 0.85}
        color="#8b5cf6"
        opacity={0.24}
        speed={-0.08}
      />

      {/* Rack slots. Lit = active, dim = idle, amber wireframe = required but late. */}
      {layout.positions.map((slot, index) => {
        const isActive = index < counts.actual;
        const isMissing = !isActive && index < counts.required;
        const rackPosition = [slot.x, 0.02, slot.z];
        if (isMissing) {
          return <GhostRack key={index} position={rackPosition} scale={compact ? 0.9 : 1.04} />;
        }
        return (
          <ServerRack
            key={index}
            position={rackPosition}
            rotation={[0, 0, 0]}
            scale={compact ? 0.9 : 1.04}
            blades={4}
            active={isActive}
            glow
          />
        );
      })}

      <FlowParticles
        targets={layout.positions}
        count={compact ? 54 : 108}
        ratio={trafficRatio}
        alert={counts.alert}
        compact={compact}
        reduced={reduced}
        size={0.08}
      />

      {!compact && (
        <OrbitControls
          makeDefault
          target={layout.target}
          enablePan={false}
          enableDamping
          dampingFactor={0.07}
          minDistance={5.6}
          maxDistance={12.5}
          minPolarAngle={Math.PI / 5}
          maxPolarAngle={Math.PI / 2.12}
          rotateSpeed={0.55}
          zoomSpeed={0.65}
        />
      )}
    </>
  );
}

export default function ElasticityScene({ estimate, hour = 0, compact = false, reduced = false }) {
  if (!estimate) return null;
  const cameraPosition = compact ? [0, 6.3, 11.6] : [0, 3.75, 8.35];
  return (
    <Canvas
      className="scene-canvas"
      shadows={!compact}
      dpr={compact ? [1, 1.3] : [1, 1.65]}
      camera={{ position: cameraPosition, fov: 40, near: 0.1, far: 60 }}
      gl={{ antialias: !compact, alpha: true, powerPreference: 'high-performance' }}
    >
      <SceneContent estimate={estimate} hour={hour} compact={compact} reduced={reduced} />
    </Canvas>
  );
}
