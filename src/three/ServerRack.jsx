import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Procedural server rack. Origin is at the bottom centre, so it sits on a platform at y = 0.
 * LED strips dim smoothly when `active` turns false, which makes elastic scaling visible.
 */
export function ServerRack({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  active = true,
  alert = false,
  blades = 5,
  ...rest
}) {
  const group = useRef();
  const level = useRef(active ? 1 : 0);
  const accent = alert ? '#fb923c' : '#22d3ee';

  const ledMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 1.8,
        roughness: 0.35,
        metalness: 0.1,
        toneMapped: false,
      }),
    [accent],
  );

  const glowMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: active ? 0.075 : 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    [accent, active],
  );

  useFrame(({ clock }, delta) => {
    level.current = THREE.MathUtils.damp(level.current, active ? 1 : 0, 3.4, delta);
    const speed = alert ? 6.5 : 2.1;
    const pulse = 0.8 + 0.2 * Math.sin(clock.elapsedTime * speed + position[0] * 2.1 + position[2]);
    ledMaterial.emissiveIntensity = 0.05 + level.current * (alert ? 2.5 : 1.9) * pulse;
    glowMaterial.opacity = 0.01 + level.current * (alert ? 0.12 : 0.07) * pulse;

    if (group.current) {
      const targetLift = level.current * 0.015;
      group.current.position.y = THREE.MathUtils.damp(group.current.position.y, position[1] + targetLift, 5, delta);
    }
  });

  const bladeYs = Array.from({ length: blades }, (_, index) => 0.24 + index * (0.62 / Math.max(1, blades - 1)));

  return (
    <group ref={group} position={position} rotation={rotation} scale={scale} {...rest}>
      {/* Base plinth */}
      <mesh position={[0, 0.035, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.72, 0.07, 0.64]} />
        <meshStandardMaterial color="#0a1222" metalness={0.9} roughness={0.28} />
      </mesh>

      {/* Main body */}
      <mesh position={[0, 0.66, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.62, 1.18, 0.55]} />
        <meshStandardMaterial color="#0c1527" metalness={0.86} roughness={0.3} />
      </mesh>

      {/* Side rails */}
      {[-0.316, 0.316].map((x) => (
        <mesh key={x} position={[x, 0.66, 0.01]} castShadow>
          <boxGeometry args={[0.022, 1.12, 0.5]} />
          <meshStandardMaterial color="#1b2a46" metalness={0.95} roughness={0.22} />
        </mesh>
      ))}

      {/* Top cap */}
      <mesh position={[0, 1.27, 0]} castShadow>
        <boxGeometry args={[0.68, 0.045, 0.6]} />
        <meshStandardMaterial color="#1a2a47" metalness={0.94} roughness={0.2} />
      </mesh>

      {/* Front panel */}
      <mesh position={[0, 0.66, 0.281]}>
        <boxGeometry args={[0.56, 1.08, 0.022]} />
        <meshStandardMaterial color="#060d1a" metalness={0.55} roughness={0.5} />
      </mesh>

      {/* Server blades + LED strips */}
      {bladeYs.map((y, index) => (
        <group key={y} position={[0, y, 0]}>
          <mesh position={[0, 0, 0.302]} castShadow>
            <boxGeometry args={[0.52, 0.1, 0.034]} />
            <meshStandardMaterial color={index % 2 === 0 ? '#101d34' : '#0d182c'} metalness={0.75} roughness={0.36} />
          </mesh>
          <mesh position={[-0.115, 0, 0.323]}>
            <boxGeometry args={[0.22, 0.017, 0.012]} />
            <primitive object={ledMaterial} attach="material" />
          </mesh>
          <mesh position={[0.19, 0, 0.323]}>
            <boxGeometry args={[0.035, 0.035, 0.012]} />
            <meshStandardMaterial color={alert ? '#f97316' : '#38bdf8'} emissive={alert ? '#f97316' : '#38bdf8'} emissiveIntensity={active ? 1.6 : 0.05} toneMapped={false} />
          </mesh>
          <mesh position={[-0.225, 0, 0.322]}>
            <boxGeometry args={[0.022, 0.05, 0.014]} />
            <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* Top status light */}
      <mesh position={[0, 1.205, 0.286]}>
        <boxGeometry args={[0.44, 0.016, 0.014]} />
        <primitive object={ledMaterial} attach="material" />
      </mesh>

      {/* Top vents */}
      {[-0.16, 0, 0.16].map((x) => (
        <mesh key={x} position={[x, 1.298, -0.05]}>
          <boxGeometry args={[0.09, 0.012, 0.32]} />
          <meshStandardMaterial color="#0a1020" metalness={0.7} roughness={0.5} />
        </mesh>
      ))}

      {/* Soft light spill in front of the rack */}
      <mesh position={[0, 0.64, 0.346]}>
        <planeGeometry args={[0.78, 1.2]} />
        <primitive object={glowMaterial} attach="material" />
      </mesh>
    </group>
  );
}

/** Amber wireframe placeholder for an instance that is required but not active yet. */
export function GhostRack({ position = [0, 0, 0], rotation = [0, 0, 0], scale = 1 }) {
  const material = useRef();
  const group = useRef();

  useFrame(({ clock }, delta) => {
    const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 4.2 + position[0]);
    if (material.current) material.current.opacity = 0.28 + pulse * 0.45;
    if (group.current) group.current.position.y = position[1] + 0.03 + pulse * 0.035;
  });

  return (
    <group ref={group} position={position} rotation={rotation} scale={scale}>
      <mesh position={[0, 0.66, 0]}>
        <boxGeometry args={[0.64, 1.22, 0.57]} />
        <meshBasicMaterial ref={material} color="#fb923c" wireframe transparent opacity={0.6} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.38, 0.44, 32]} />
        <meshBasicMaterial color="#fb923c" transparent opacity={0.4} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
}

export default ServerRack;
