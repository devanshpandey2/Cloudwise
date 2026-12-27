import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Grid } from '@react-three/drei';
import { ServerRack } from './ServerRack.jsx';

function Corridor({ compact, reduced }) {
  const cameraRig = useRef();
  const pulseA = useRef();
  const pulseB = useRef();

  useFrame(({ camera, clock }, delta) => {
    const time = clock.elapsedTime;
    if (!reduced) {
      camera.position.x = Math.sin(time * 0.14) * 0.3;
      camera.position.y = 1.72 + Math.sin(time * 0.21) * 0.07;
      camera.lookAt(0, 1.25, -4.2);
      if (pulseA.current) pulseA.current.position.z = -((time * 2.2) % 13) + 2;
      if (pulseB.current) pulseB.current.position.z = -(((time + 5) * 1.8) % 13) + 2;
    }
    if (cameraRig.current) cameraRig.current.position.x = camera.position.x;
  });

  const rackPositions = compact ? [0.6, -2.2, -5.0] : [1.2, -1.2, -3.6, -6.0, -8.4];
  const colors = ['#22d3ee', '#60a5fa', '#8b5cf6'];

  return (
    <>
      <fog attach="fog" args={['#030712', 7, compact ? 17 : 21]} />
      <ambientLight intensity={0.32} color="#93c5fd" />
      <hemisphereLight args={['#3b82f6', '#030712', 0.5]} />
      <directionalLight position={[2, 6, 4]} intensity={1.1} color="#bfdbfe" />
      <pointLight position={[0, 2.4, 3]} intensity={24} distance={14} decay={2} color="#22d3ee" />
      <pointLight position={[0, 2.4, -3.2]} intensity={20} distance={14} decay={2} color="#3b82f6" />
      <pointLight position={[0, 2.6, -8]} intensity={26} distance={16} decay={2} color="#8b5cf6" />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -5]}>
        <planeGeometry args={[30, 34]} />
        <meshStandardMaterial color="#050b18" metalness={0.72} roughness={0.32} />
      </mesh>
      <Grid
        position={[0, 0.002, -5]}
        args={[20, 34]}
        cellSize={0.8}
        sectionSize={3.2}
        cellColor="#12233d"
        sectionColor="#1e3a8a"
        cellThickness={0.55}
        sectionThickness={0.8}
        fadeDistance={compact ? 15 : 19}
        fadeStrength={1.8}
      />

      {/* Central light path */}
      <mesh position={[0, 0.02, -5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.055, 22]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.55} toneMapped={false} />
      </mesh>
      <mesh ref={pulseA} position={[0, 0.09, 1]}>
        <sphereGeometry args={[0.075, 10, 10]} />
        <meshBasicMaterial color="#a5f3fc" toneMapped={false} />
      </mesh>
      <mesh ref={pulseB} position={[0, 0.09, -4]}>
        <sphereGeometry args={[0.06, 10, 10]} />
        <meshBasicMaterial color="#c4b5fd" toneMapped={false} />
      </mesh>

      {rackPositions.map((z, rowIndex) => (
        <group key={z}>
          <ServerRack
            position={[-2.35, 0, z]}
            rotation={[0, Math.PI / 2, 0]}
            scale={1.18}
            blades={5}
            active={(rowIndex + 0) % 3 !== 1}
          />
          <ServerRack
            position={[2.35, 0, z]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={1.18}
            blades={5}
            active={(rowIndex + 1) % 3 !== 1}
          />
          {/* Ceiling light bar */}
          <mesh position={[0, 3.15, z - 0.4]}>
            <boxGeometry args={[1.5, 0.025, 0.06]} />
            <meshBasicMaterial color={colors[rowIndex % colors.length]} transparent opacity={0.7} toneMapped={false} />
          </mesh>
          <pointLight
            position={[0, 2.8, z - 0.3]}
            intensity={3.2}
            distance={5}
            decay={2}
            color={colors[rowIndex % colors.length]}
          />
        </group>
      ))}

      {/* Ceiling cable guides to add depth */}
      {[-1.4, -0.7, 0, 0.7, 1.4].map((x) => (
        <mesh key={x} position={[x, 3.3, -5]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 20, 6]} />
          <meshBasicMaterial color="#1e3a8a" transparent opacity={0.5} />
        </mesh>
      ))}
    </>
  );
}

export default function DataCenterBackdrop({ compact = false, reduced = false, active = true }) {
  return (
    <Canvas
      className="scene-canvas"
      frameloop={active && !reduced ? 'always' : 'demand'}
      dpr={compact ? [1, 1.15] : [1, 1.45]}
      camera={{ position: [0, 1.72, 9], fov: 46, near: 0.1, far: 45 }}
      gl={{ antialias: !compact, alpha: true, powerPreference: 'high-performance' }}
    >
      <Corridor compact={compact} reduced={reduced} />
    </Canvas>
  );
}
