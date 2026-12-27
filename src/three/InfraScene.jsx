import { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Grid, OrbitControls, QuadraticBezierLine, RoundedBox, useCursor } from '@react-three/drei';
import { AnimatePresence, motion } from 'framer-motion';
import * as THREE from 'three';
import {
  AppWindow,
  Box,
  Cpu,
  Database,
  Gauge,
  HardDrive,
  IndianRupee,
  Layers,
  MemoryStick,
  Network,
  Radio,
  Server,
  X,
} from 'lucide-react';
import { buildInfraNodes } from '../lib/infraModel.js';
import { formatPct, inr } from '../lib/format.js';
import { ServerRack } from './ServerRack.jsx';

const POS = {
  cluster: [-1.1, 0, -1.45],
  vm: [-4.05, 0, -0.55],
  app: [-3.45, 0, 2.25],
  database: [1.15, 0, -2.15],
  storage: [4.15, 0, -1.25],
  balancer: [0.35, 0, 2.9],
};

const LINKS = [
  { start: [-3.3, 1.0, 2.2], end: [-1.8, 0.9, -0.85], color: '#22d3ee', lift: 0.65, speed: 0.19, offset: 0 },
  { start: [0.35, 1.55, 2.85], end: [-3.15, 1.05, 2.35], color: '#3b82f6', lift: 0.8, speed: 0.22, offset: 0.3 },
  { start: [0.35, 1.55, 2.85], end: [-0.25, 1.0, -0.8], color: '#3b82f6', lift: 0.95, speed: 0.17, offset: 0.6 },
  { start: [0.05, 0.85, -1.25], end: [0.85, 0.72, -1.85], color: '#8b5cf6', lift: 0.45, speed: 0.25, offset: 0.15 },
  { start: [0.12, 0.72, -1.5], end: [3.8, 0.76, -1.22], color: '#22d3ee', lift: 0.55, speed: 0.2, offset: 0.55 },
  { start: [-3.85, 1.0, -0.45], end: [-2.0, 0.8, -0.95], color: '#60a5fa', lift: 0.5, speed: 0.23, offset: 0.4 },
];

function useNodeInteraction(id, onSelect, setHovered) {
  const [hovered, setHoveredLocal] = useState(false);
  useCursor(hovered);
  return {
    hovered,
    handlers: {
      onClick: (event) => {
        event.stopPropagation();
        onSelect(id);
      },
      onPointerOver: (event) => {
        event.stopPropagation();
        setHoveredLocal(true);
        setHovered(id);
      },
      onPointerOut: (event) => {
        event.stopPropagation();
        setHoveredLocal(false);
        setHovered(null);
      },
    },
  };
}

function accentFor(selected, hovered) {
  if (selected) return '#22d3ee';
  if (hovered) return '#60a5fa';
  return '#2563eb';
}

/* ------------------------------------------------------------------ */
/* Node models                                                         */
/* ------------------------------------------------------------------ */

function RackZone({ activeRacks, selected, onSelect, setHovered }) {
  const { hovered, handlers } = useNodeInteraction('cluster', onSelect, setHovered);
  const accent = accentFor(selected, hovered);
  return (
    <group position={POS.cluster} {...handlers}>
      <RoundedBox args={[3.15, 0.16, 1.55]} radius={0.07} smoothness={3} position={[0, 0.08, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#0c1930" metalness={0.86} roughness={0.27} />
      </RoundedBox>
      <mesh position={[0, 0.166, 0.78]}>
        <boxGeometry args={[2.75, 0.024, 0.028]} />
        <meshBasicMaterial color={accent} transparent opacity={selected ? 0.95 : 0.55} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.95, 2.03, 80, 1, 0, Math.PI * 1.35]} />
        <meshBasicMaterial color={accent} transparent opacity={selected ? 0.75 : 0.3} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      {[-0.86, 0, 0.86].map((x, index) => (
        <ServerRack key={x} position={[x, 0.17, 0]} scale={0.94} blades={5} active={index < activeRacks} glow />
      ))}
      {selected && (
        <pointLight position={[0, 1.5, 0.8]} intensity={6} distance={5} decay={2} color="#22d3ee" />
      )}
    </group>
  );
}

function VmNode({ selected, onSelect, setHovered }) {
  const { hovered, handlers } = useNodeInteraction('vm', onSelect, setHovered);
  const ringA = useRef();
  const ringB = useRef();
  const core = useRef();
  const accent = accentFor(selected, hovered);

  useFrame(({ clock }, delta) => {
    if (ringA.current) ringA.current.rotation.z += delta * 0.45;
    if (ringB.current) ringB.current.rotation.z -= delta * 0.32;
    if (core.current) {
      core.current.rotation.y += delta * 0.55;
      core.current.position.y = 0.96 + Math.sin(clock.elapsedTime * 1.4) * 0.035;
    }
  });

  return (
    <group position={POS.vm} {...handlers}>
      <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.68, 0.8, 0.14, 36]} />
        <meshStandardMaterial color="#0b172d" metalness={0.88} roughness={0.26} />
      </mesh>
      <mesh position={[0, 0.148, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.58, 0.67, 56]} />
        <meshBasicMaterial color={accent} transparent opacity={selected ? 0.95 : 0.55} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.96, 0]}>
        <capsuleGeometry args={[0.34, 0.64, 8, 20]} />
        <meshPhysicalMaterial
          color="#3b82f6"
          transparent
          opacity={selected ? 0.42 : 0.26}
          roughness={0.12}
          metalness={0.15}
          clearcoat={1}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={core} position={[0, 0.96, 0]}>
        <icosahedronGeometry args={[0.2, 0]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.7} roughness={0.25} toneMapped={false} />
      </mesh>
      <mesh ref={ringA} position={[0, 0.96, 0]} rotation={[Math.PI / 2.4, 0, 0]}>
        <torusGeometry args={[0.55, 0.012, 6, 64]} />
        <meshBasicMaterial color={accent} transparent opacity={0.78} toneMapped={false} />
      </mesh>
      <mesh ref={ringB} position={[0, 0.96, 0]} rotation={[Math.PI / 3, 0.5, 0.2]}>
        <torusGeometry args={[0.68, 0.008, 6, 64]} />
        <meshBasicMaterial color="#8b5cf6" transparent opacity={0.65} toneMapped={false} />
      </mesh>
    </group>
  );
}

function AppNode({ selected, onSelect, setHovered }) {
  const { hovered, handlers } = useNodeInteraction('app', onSelect, setHovered);
  const accent = accentFor(selected, hovered);
  return (
    <group position={POS.app} {...handlers}>
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.6, 0.7, 0.12, 32]} />
        <meshStandardMaterial color="#0b172d" metalness={0.88} roughness={0.26} />
      </mesh>
      <mesh position={[0, 0.13, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.48, 0.57, 48]} />
        <meshBasicMaterial color={accent} transparent opacity={selected ? 0.95 : 0.5} toneMapped={false} />
      </mesh>
      <Float speed={2} rotationIntensity={0.45} floatIntensity={0.65}>
        <mesh position={[-0.24, 1.0, 0]} castShadow>
          <icosahedronGeometry args={[0.27, 1]} />
          <meshStandardMaterial color="#3b82f6" emissive="#1d4ed8" emissiveIntensity={0.8} roughness={0.24} metalness={0.45} />
        </mesh>
        <mesh position={[0.27, 1.17, 0.06]} castShadow>
          <boxGeometry args={[0.34, 0.34, 0.34]} />
          <meshStandardMaterial color="#0ea5e9" emissive="#0e7490" emissiveIntensity={0.7} roughness={0.24} metalness={0.5} />
        </mesh>
        <mesh position={[0, 1.08, 0]} rotation={[0.4, 0.2, 0.7]}>
          <torusGeometry args={[0.44, 0.012, 6, 52]} />
          <meshBasicMaterial color={accent} transparent opacity={0.75} toneMapped={false} />
        </mesh>
      </Float>
    </group>
  );
}

function DatabaseNode({ selected, onSelect, setHovered }) {
  const { hovered, handlers } = useNodeInteraction('database', onSelect, setHovered);
  const accent = accentFor(selected, hovered);
  return (
    <group position={POS.database} {...handlers}>
      <RoundedBox args={[1.6, 0.14, 1.45]} radius={0.07} smoothness={3} position={[0, 0.07, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#0c1930" metalness={0.86} roughness={0.27} />
      </RoundedBox>
      {[0.36, 0.68, 1.0].map((y, index) => (
        <group key={y} position={[0, y, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.5, 0.5, 0.28, 36]} />
            <meshStandardMaterial color="#1b1842" metalness={0.72} roughness={0.25} emissive="#4c1d95" emissiveIntensity={0.22} />
          </mesh>
          <mesh position={[0, 0.143, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.34, 0.43, 44]} />
            <meshBasicMaterial color={selected ? '#a78bfa' : '#8b5cf6'} transparent opacity={0.85 - index * 0.12} toneMapped={false} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.146, 0.67]}>
        <boxGeometry args={[1.3, 0.024, 0.028]} />
        <meshBasicMaterial color={selected ? '#a78bfa' : accent} transparent opacity={0.8} toneMapped={false} />
      </mesh>
    </group>
  );
}

function StorageNode({ selected, onSelect, setHovered }) {
  const { hovered, handlers } = useNodeInteraction('storage', onSelect, setHovered);
  const accent = accentFor(selected, hovered);
  const cubes = [
    { p: [0, 0.86, 0], speed: 2.1, size: 0.68 },
    { p: [-0.52, 0.46, 0.3], speed: 2.6, size: 0.56 },
    { p: [0.52, 0.44, 0.24], speed: 1.8, size: 0.56 },
  ];
  return (
    <group position={POS.storage} {...handlers}>
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.92, 1.02, 0.12, 36]} />
        <meshStandardMaterial color="#0b172d" metalness={0.88} roughness={0.26} />
      </mesh>
      <mesh position={[0, 0.128, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.7, 0.8, 56]} />
        <meshBasicMaterial color={accent} transparent opacity={selected ? 0.95 : 0.5} toneMapped={false} />
      </mesh>
      {cubes.map((cube, index) => (
        <Float key={index} speed={cube.speed} rotationIntensity={0.5} floatIntensity={0.45}>
          <group position={cube.p} rotation={[0, index * 0.6, 0]}>
            <mesh castShadow>
              <boxGeometry args={[cube.size, cube.size, cube.size]} />
              <meshStandardMaterial color="#0f223f" metalness={0.8} roughness={0.2} emissive="#0c4a6e" emissiveIntensity={0.25} />
            </mesh>
            <mesh scale={1.03}>
              <boxGeometry args={[cube.size, cube.size, cube.size]} />
              <meshBasicMaterial color={selected ? '#67e8f9' : '#22d3ee'} wireframe transparent opacity={0.55} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0, cube.size / 2 + 0.006]}>
              <planeGeometry args={[cube.size * 0.46, 0.028]} />
              <meshBasicMaterial color={accent} toneMapped={false} />
            </mesh>
          </group>
        </Float>
      ))}
    </group>
  );
}

function LoadBalancerCore({ accent }) {
  const ringA = useRef();
  const ringB = useRef();
  useFrame((_, delta) => {
    if (ringA.current) ringA.current.rotation.z += delta * 0.6;
    if (ringB.current) ringB.current.rotation.z -= delta * 0.45;
  });
  return (
    <Float speed={2.2} rotationIntensity={0.55} floatIntensity={0.7}>
      <group position={[0, 1.78, 0]}>
        <mesh castShadow>
          <octahedronGeometry args={[0.46, 0]} />
          <meshStandardMaterial color="#1d4ed8" emissive="#1d4ed8" emissiveIntensity={0.65} metalness={0.6} roughness={0.2} flatShading />
        </mesh>
        <mesh scale={1.06}>
          <octahedronGeometry args={[0.46, 0]} />
          <meshBasicMaterial color="#67e8f9" wireframe transparent opacity={0.65} toneMapped={false} />
        </mesh>
        <mesh ref={ringA} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.72, 0.013, 6, 64]} />
          <meshBasicMaterial color={accent} transparent opacity={0.85} toneMapped={false} />
        </mesh>
        <mesh ref={ringB} rotation={[Math.PI / 2.7, 0.5, 0.2]}>
          <torusGeometry args={[0.86, 0.009, 6, 64]} />
          <meshBasicMaterial color="#8b5cf6" transparent opacity={0.7} toneMapped={false} />
        </mesh>
      </group>
    </Float>
  );
}

function LoadBalancerNode({ selected, onSelect, setHovered }) {
  const { hovered, handlers } = useNodeInteraction('balancer', onSelect, setHovered);
  const accent = accentFor(selected, hovered);
  return (
    <group position={POS.balancer} {...handlers}>
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.74, 0.86, 0.12, 36]} />
        <meshStandardMaterial color="#0b172d" metalness={0.88} roughness={0.26} />
      </mesh>
      <mesh position={[0, 0.128, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.5, 0.62, 48]} />
        <meshBasicMaterial color={accent} transparent opacity={selected ? 0.95 : 0.5} toneMapped={false} />
      </mesh>
      {/* Holographic tether */}
      <mesh position={[0, 0.95, 0]}>
        <cylinderGeometry args={[0.012, 0.05, 1.55, 8, 1, true]} />
        <meshBasicMaterial color={accent} transparent opacity={0.3} depthWrite={false} toneMapped={false} />
      </mesh>
      <LoadBalancerCore accent={accent} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Links and scene                                                     */
/* ------------------------------------------------------------------ */

function Beam({ start, end, lift, color, speed, offset }) {
  const curve = useMemo(() => {
    const from = new THREE.Vector3(...start);
    const to = new THREE.Vector3(...end);
    const mid = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
    mid.y = Math.max(from.y, to.y) + lift;
    return new THREE.QuadraticBezierCurve3(from, mid, to);
  }, [start, end, lift]);
  const dotA = useRef();
  const dotB = useRef();

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    const tA = (time * speed + offset) % 1;
    const tB = (tA + 0.5) % 1;
    if (dotA.current) {
      curve.getPoint(tA, dotA.current.position);
      dotA.current.scale.setScalar(0.7 + Math.sin(tA * Math.PI) * 0.7);
    }
    if (dotB.current) {
      curve.getPoint(tB, dotB.current.position);
      dotB.current.scale.setScalar(0.6 + Math.sin(tB * Math.PI) * 0.6);
    }
  });

  return (
    <group>
      <QuadraticBezierLine start={start} end={end} lineWidth={1.05} color={color} transparent opacity={0.3} />
      <mesh ref={dotA}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh ref={dotB}>
        <sphereGeometry args={[0.034, 10, 10]} />
        <meshBasicMaterial color="#f8fafc" toneMapped={false} />
      </mesh>
    </group>
  );
}

function SceneContent({ estimate, nodes, compact, selectedId, onSelect, hoveredId, setHoveredId, reduced }) {
  const instances = estimate.metrics.requiredInstancesPeak;
  const activeRacks = Math.min(3, Math.max(1, Math.ceil(instances / 2)));

  const mountProps = (id) => ({
    selected: selectedId === id,
    onSelect,
    setHovered: setHoveredId,
    hovered: hoveredId === id,
  });

  return (
    <>
      <fog attach="fog" args={['#030712', compact ? 16 : 13, compact ? 34 : 27]} />
      <ambientLight intensity={0.52} color="#93c5fd" />
      <hemisphereLight args={['#60a5fa', '#050a16', 0.65]} />
      <directionalLight
        position={[5, 9, 5.5]}
        intensity={2.15}
        color="#e0f2fe"
        castShadow={!compact}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-bias={-0.0004}
      />
      <pointLight position={[-4.5, 2.4, 2.8]} intensity={22} distance={14} decay={2} color="#3b82f6" />
      <pointLight position={[4.4, 2.2, 1.6]} intensity={18} distance={14} decay={2} color="#22d3ee" />
      <pointLight position={[0.5, 2.8, 3.4]} intensity={16} distance={13} decay={2} color="#8b5cf6" />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.025, 0]} receiveShadow>
        <planeGeometry args={[34, 34]} />
        <meshStandardMaterial color="#050b18" metalness={0.55} roughness={0.42} />
      </mesh>
      <Grid
        position={[0, 0, 0]}
        args={[30, 30]}
        cellSize={0.55}
        sectionSize={2.2}
        cellColor="#152845"
        sectionColor="#1d4ed8"
        cellThickness={0.55}
        sectionThickness={0.75}
        fadeDistance={compact ? 22 : 19}
        fadeStrength={1.7}
      />

      <group scale={compact ? 0.7 : 1}>
        {/* Metallic infrastructure platform */}
        <RoundedBox args={[10.7, 0.16, 8.2]} radius={0.12} smoothness={3} position={[0, -0.08, -0.15]} receiveShadow castShadow={!compact}>
          <meshStandardMaterial color="#091426" metalness={0.84} roughness={0.3} />
        </RoundedBox>
        <mesh position={[0, -0.012, 3.93]}>
          <boxGeometry args={[10.1, 0.024, 0.028]} />
          <meshBasicMaterial color="#2563eb" transparent opacity={0.7} toneMapped={false} />
        </mesh>
        <mesh position={[0, -0.012, -4.23]}>
          <boxGeometry args={[10.1, 0.024, 0.028]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.45} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.004, -0.2]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[5.0, 5.06, 120, 1, 0, Math.PI * 1.55]} />
          <meshBasicMaterial color="#3b82f6" transparent opacity={0.35} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>

        {LINKS.map((link, index) => (
          <Beam key={index} {...link} />
        ))}

        <RackZone activeRacks={activeRacks} {...mountProps('cluster')} />
        <VmNode {...mountProps('vm')} />
        <AppNode {...mountProps('app')} />
        <DatabaseNode {...mountProps('database')} />
        <StorageNode {...mountProps('storage')} />
        <LoadBalancerNode {...mountProps('balancer')} />
      </group>

      <OrbitControls
        makeDefault
        target={compact ? [0, 0.65, -0.2] : [0, 0.55, -0.35]}
        enablePan={!compact}
        enableDamping
        dampingFactor={0.07}
        minDistance={compact ? 11 : 7.5}
        maxDistance={compact ? 21 : 16}
        minPolarAngle={Math.PI / 5}
        maxPolarAngle={Math.PI / 2.08}
        rotateSpeed={0.55}
        zoomSpeed={0.65}
      />
      {reduced && null}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* DOM overlay                                                         */
/* ------------------------------------------------------------------ */

const NODE_ICONS = { server: Server, cpu: Cpu, app: AppWindow, database: Database, storage: HardDrive, network: Network };
const STAT_ITEMS = [
  { key: 'capacity', label: 'Resource capacity', icon: Box, noteKey: 'capacityNote' },
  { key: 'cpuUtil', label: 'CPU utilisation', icon: Gauge, noteKey: 'cpuNote', cpu: true },
  { key: 'ram', label: 'RAM', icon: MemoryStick },
  { key: 'costPerHour', label: 'Cost per hour', icon: IndianRupee, noteKey: 'costNote', cost: true },
  { key: 'activeInstances', label: 'Active instances', icon: Layers, noteKey: 'activeNote' },
  { key: 'network', label: 'Network activity', icon: Radio, noteKey: 'networkNote' },
];

export default function InfraScene({ estimate, compact = false, reduced = false }) {
  const nodes = useMemo(() => buildInfraNodes(estimate), [estimate]);
  const [selectedId, setSelectedId] = useState('cluster');
  const [hoveredId, setHoveredId] = useState(null);
  const selected = nodes.find((node) => node.id === selectedId) || null;
  const SelectedIcon = selected ? NODE_ICONS[selected.icon] || Server : Server;

  if (!estimate || !nodes.length) return null;

  return (
    <div className="infra-shell">
      <div className="infra-canvas">
        <Canvas
          className="scene-canvas"
          shadows={!compact}
          dpr={compact ? [1, 1.3] : [1, 1.65]}
          camera={{ position: compact ? [0, 8.7, 14.6] : [0, 4.9, 10.4], fov: 40, near: 0.1, far: 70 }}
          gl={{ antialias: !compact, alpha: true, powerPreference: 'high-performance' }}
        >
          <SceneContent
            estimate={estimate}
            nodes={nodes}
            compact={compact}
            selectedId={selectedId}
            onSelect={setSelectedId}
            hoveredId={hoveredId}
            setHoveredId={setHoveredId}
            reduced={reduced}
          />
        </Canvas>
      </div>

      <div className="scene-topline">
        <span className="scene-pill">
          <span className="live-dot" />
          Live topology
        </span>
        <span className="scene-topline-name">{estimate.workload.name}</span>
      </div>

      <div className="scene-hint">
        {compact ? 'Drag to orbit · Pinch to zoom · Tap a node' : 'Drag to orbit · Scroll to zoom · Click any node'}
      </div>

      <AnimatePresence mode="wait">
        {selected && (
          <motion.aside
            key={selected.id}
            className="node-panel glass"
            initial={{ opacity: 0, x: 18, y: 8 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, x: 12, y: 6 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            aria-live="polite"
          >
            <div className="node-panel-head">
              <div className="node-panel-title">
                <span className="node-panel-icon">
                  <SelectedIcon size={18} aria-hidden="true" />
                </span>
                <div>
                  <span className="node-panel-kind">{selected.kind}</span>
                  <h3>{selected.label}</h3>
                </div>
              </div>
              <button type="button" className="icon-btn" onClick={() => setSelectedId(null)} aria-label="Close node details">
                <X size={16} />
              </button>
            </div>

            <dl className="node-stats">
              {STAT_ITEMS.map((item) => {
                const Icon = item.icon;
                const value = selected[item.key];
                let display = value;
                if (item.cpu) display = formatPct(value, 0);
                if (item.cost) display = value === 0 ? 'Included' : inr(value, 2);
                return (
                  <div className="node-stat" key={item.key}>
                    <dt>
                      <Icon size={13} aria-hidden="true" />
                      {item.label}
                    </dt>
                    <dd>{display}</dd>
                    {item.cpu && (
                      <div className="node-cpu-track" aria-hidden="true">
                        <span style={{ width: `${Math.min(100, Math.max(3, value))}%` }} />
                      </div>
                    )}
                    {item.noteKey && selected[item.noteKey] && <small>{selected[item.noteKey]}</small>}
                  </div>
                );
              })}
            </dl>

            <p className="node-panel-foot">Simulated architecture model. Costs are allocated from your live estimate.</p>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
