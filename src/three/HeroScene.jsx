import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Html, QuadraticBezierLine, Sparkles, shaderMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { Cpu, Database, Network, Sparkles as SparklesIcon } from 'lucide-react';
import { ServerRack } from './ServerRack.jsx';

/* ------------------------------------------------------------------ */
/* Procedural cloud shader                                             */
/* ------------------------------------------------------------------ */

const cloudVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uAmp;

  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying float vNoise;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
      mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 4; i++) {
      value += amplitude * noise(p);
      p = p * 2.03 + vec3(7.1, 3.7, 11.3);
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vec3 seed = modelMatrix[3].xyz;
    float n = fbm(position * 1.65 + seed * 0.33 + vec3(0.0, uTime * 0.085, 0.0));
    vNoise = n;

    vec3 displaced = position + normal * (n - 0.5) * uAmp;
    vec4 world = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = world.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const cloudFragmentShader = /* glsl */ `
  uniform vec3 uColorTop;
  uniform vec3 uColorBottom;
  uniform vec3 uColorRim;
  uniform vec3 uLightDir;
  uniform float uOpacity;

  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying float vNoise;

  void main() {
    vec3 normal = normalize(vNormalW);
    vec3 light = normalize(uLightDir);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);

    float diffuse = clamp(dot(normal, light) * 0.5 + 0.5, 0.0, 1.0);
    float fresnel = pow(1.0 - clamp(dot(normal, viewDir), 0.0, 1.0), 2.2);
    float detail = smoothstep(0.22, 0.85, vNoise);

    vec3 base = mix(uColorBottom, uColorTop, clamp(diffuse * 0.72 + detail * 0.34, 0.0, 1.0));
    vec3 color = base + uColorRim * fresnel * 0.55 + uColorRim * pow(detail, 3.0) * 0.06;

    gl_FragColor = vec4(color, uOpacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/* drei's shaderMaterial takes raw values (not { value } wrappers). */
const CloudMaterial = shaderMaterial(
  {
    uTime: 0,
    uAmp: 0.24,
    uColorTop: new THREE.Color('#f8fafc'),
    uColorBottom: new THREE.Color('#3b82f6'),
    uColorRim: new THREE.Color('#67e8f9'),
    uLightDir: new THREE.Vector3(0.45, 0.8, 0.55).normalize(),
    uOpacity: 0.78,
  },
  cloudVertexShader,
  cloudFragmentShader,
);

const CLOUD_BLOBS = [
  { p: [0, 0.1, 0], s: [2.55, 1.5, 1.65] },
  { p: [-1.6, -0.15, 0.15], s: [1.55, 1.2, 1.35] },
  { p: [1.7, -0.1, 0], s: [1.65, 1.28, 1.4] },
  { p: [-0.85, 0.72, 0.05], s: [1.35, 1.2, 1.25] },
  { p: [0.8, 0.78, -0.08], s: [1.5, 1.3, 1.25] },
  { p: [0, 1.0, -0.25], s: [1.4, 1.05, 1.15] },
  { p: [-2.25, 0.12, -0.25], s: [0.95, 0.82, 0.9] },
  { p: [2.35, 0.15, -0.2], s: [1.0, 0.85, 0.95] },
  { p: [-0.8, 0.3, 0.72], s: [1.1, 0.9, 0.9] },
  { p: [0.82, 0.3, 0.68], s: [1.15, 0.95, 0.9] },
  { p: [-1.1, -0.22, -0.5], s: [1.35, 1.0, 1.2] },
  { p: [1.1, -0.2, -0.52], s: [1.4, 1.02, 1.2] },
];

function makeVaporTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.32, 'rgba(219,234,254,0.72)');
  gradient.addColorStop(0.68, 'rgba(147,197,253,0.2)');
  gradient.addColorStop(1, 'rgba(147,197,253,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function seededRandom(seedValue) {
  let seed = seedValue;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/* Cloud                                                               */
/* ------------------------------------------------------------------ */

function CloudVapor({ count, reduced }) {
  const points = useRef();
  const sprite = useMemo(makeVaporTexture, []);
  const positions = useMemo(() => {
    const random = seededRandom(29);
    const array = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      const u = random() * 2 - 1;
      const theta = random() * Math.PI * 2;
      const radius = Math.cbrt(random());
      const ring = Math.sqrt(1 - u * u);
      array[index * 3] = radius * ring * Math.cos(theta) * 3.95;
      array[index * 3 + 1] = radius * u * 1.9 + 0.12;
      array[index * 3 + 2] = radius * ring * Math.sin(theta) * 2.35;
    }
    return array;
  }, [count]);

  useFrame(({ clock }) => {
    if (!points.current) return;
    const time = clock.elapsedTime;
    points.current.rotation.y = time * (reduced ? 0.008 : 0.028);
    points.current.rotation.z = Math.sin(time * 0.12) * 0.04;
    points.current.position.y = Math.sin(time * 0.35) * 0.05;
  });

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial
        map={sprite}
        color="#bfdbfe"
        size={0.58}
        sizeAttenuation
        transparent
        opacity={0.46}
        alphaTest={0.01}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
}

function Cloud({ compact, reduced }) {
  const group = useRef();
  const material = useMemo(() => {
    const next = new CloudMaterial();
    next.transparent = true;
    next.depthWrite = false;
    next.side = THREE.FrontSide;
    return next;
  }, []);
  const geometry = useMemo(() => new THREE.IcosahedronGeometry(1, compact ? 2 : 4), [compact]);

  useFrame(({ clock, pointer }) => {
    const time = clock.elapsedTime;
    material.uniforms.uTime.value = reduced ? time * 0.22 : time;
    if (!group.current) return;
    if (reduced) {
      group.current.position.y = 0;
      group.current.rotation.y = 0;
      group.current.rotation.z = 0;
      return;
    }
    group.current.position.y = Math.sin(time * 0.42) * 0.12;
    group.current.rotation.y = Math.sin(time * 0.16) * 0.055 + pointer.x * 0.075;
    group.current.rotation.z = Math.sin(time * 0.21) * 0.012;
  });

  return (
    <group ref={group}>
      {/* Dense inner body so the cloud feels solid, not hollow */}
      <mesh position={[0, -0.02, -0.12]} scale={[2.2, 1.38, 1.52]}>
        <icosahedronGeometry args={[1, compact ? 2 : 3]} />
        <meshStandardMaterial color="#e0f2fe" emissive="#3b82f6" emissiveIntensity={0.12} roughness={1} metalness={0} />
      </mesh>

      {CLOUD_BLOBS.map((blob, index) => (
        <mesh
          key={index}
          geometry={geometry}
          material={material}
          position={blob.p}
          scale={blob.s}
          rotation={[index * 0.31, index * 0.47, index * 0.19]}
        />
      ))}

      <CloudVapor count={compact ? 230 : 580} reduced={reduced} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Holographic rings, clusters and fiber links                         */
/* ------------------------------------------------------------------ */

function HoloRing({ radius, tube, color, opacity, tilt, speed, arc = Math.PI * 2 }) {
  const group = useRef();
  useFrame((_, delta) => {
    if (group.current) group.current.rotation.z += delta * speed;
  });
  return (
    <group rotation={tilt}>
      <group ref={group}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[radius, tube, 8, 150, arc]} />
          <meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} />
        </mesh>
        <mesh position={[radius * Math.cos(arc * 0.7), radius * Math.sin(arc * 0.7), 0]}>
          <sphereGeometry args={[tube * 2.6, 10, 10]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

function HoloRings() {
  return (
    <group position={[0, 0.12, 0]}>
      <HoloRing radius={3.72} tube={0.012} color="#22d3ee" opacity={0.44} tilt={[0.34, 0.08, 0.17]} speed={0.12} arc={Math.PI * 1.42} />
      <HoloRing radius={4.28} tube={0.006} color="#60a5fa" opacity={0.3} tilt={[0.42, -0.24, -0.22]} speed={-0.08} arc={Math.PI * 1.65} />
      <HoloRing radius={3.05} tube={0.007} color="#8b5cf6" opacity={0.36} tilt={[0.2, 0.42, 0.52]} speed={0.16} arc={Math.PI * 1.15} />
    </group>
  );
}

function DataCenterCluster({ position, scale = 1, rotation = 0, accent = '#22d3ee', racks = 2 }) {
  return (
    <group position={position} rotation={[0, rotation, 0]} scale={scale}>
      <mesh position={[0, -0.09, 0]}>
        <cylinderGeometry args={[1.02, 1.12, 0.14, 6]} />
        <meshStandardMaterial color="#0d1a31" metalness={0.88} roughness={0.26} />
      </mesh>
      <mesh position={[0, -0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.86, 0.95, 64]} />
        <meshBasicMaterial color={accent} transparent opacity={0.62} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.72, 0.8, 0.05, 6]} />
        <meshStandardMaterial color="#12213d" metalness={0.92} roughness={0.2} />
      </mesh>

      {Array.from({ length: racks }, (_, index) => (
        <ServerRack
          key={index}
          position={racks === 2 ? [-0.29 + index * 0.6, 0.045, index === 0 ? 0.04 : -0.04] : [-0.5 + index * 0.5, 0.045, 0]}
          rotation={[0, index === 0 ? 0.1 : -0.12, 0]}
          scale={racks === 2 ? 0.8 : 0.64}
          blades={4}
          glow
          active
        />
      ))}

      <Float speed={2.1} rotationIntensity={0.7} floatIntensity={0.6}>
        <mesh position={[0, 1.62, 0]}>
          <octahedronGeometry args={[0.15, 0]} />
          <meshBasicMaterial color={accent} toneMapped={false} />
        </mesh>
        <mesh position={[0, 1.62, 0]} rotation={[0.5, 0.9, 0]}>
          <torusGeometry args={[0.26, 0.008, 6, 40]} />
          <meshBasicMaterial color={accent} transparent opacity={0.7} toneMapped={false} />
        </mesh>
      </Float>

      <pointLight position={[0, 0.95, 0.55]} color={accent} intensity={3.2} distance={3.4} decay={2} />
    </group>
  );
}

function DataPulse({ start, mid, end, color = '#67e8f9', speed = 0.17, offset = 0, size = 0.055 }) {
  const ref = useRef();
  const curve = useMemo(
    () =>
      new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(...start),
        new THREE.Vector3(...mid),
        new THREE.Vector3(...end),
      ),
    [start, mid, end],
  );

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = (clock.elapsedTime * speed + offset) % 1;
    curve.getPoint(t, ref.current.position);
    const scale = 0.65 + Math.sin(t * Math.PI) * 0.75;
    ref.current.scale.setScalar(scale);
  });

  return (
    <mesh ref={ref}>
      <sphereGeometry args={[size, 10, 10]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>
  );
}

function FiberLink({ start, mid, end, color, offset }) {
  return (
    <group>
      <QuadraticBezierLine start={start} end={end} lineWidth={1.1} color={color} transparent opacity={0.36} />
      <DataPulse start={start} mid={mid} end={end} color={color} offset={offset} />
      <DataPulse start={start} mid={mid} end={end} color="#f8fafc" offset={offset + 0.48} size={0.032} />
    </group>
  );
}

function FloatingNode({ position, color, size = 0.16, speed = 2 }) {
  return (
    <Float speed={speed} rotationIntensity={1.2} floatIntensity={0.9}>
      <mesh position={position}>
        <icosahedronGeometry args={[size, 0]} />
        <meshBasicMaterial color={color} wireframe transparent opacity={0.55} toneMapped={false} />
      </mesh>
    </Float>
  );
}

const CHIPS = [
  { label: 'Elastic compute', position: [1.7, -1.05, 1.15], Icon: Cpu },
  { label: 'Object storage', position: [3.45, 0.45, 1.05], Icon: Database },
  { label: 'Fiber network', position: [3.15, 1.85, -0.25], Icon: Network },
  { label: 'Cloud intelligence', position: [0.35, 2.15, -0.15], Icon: SparklesIcon },
];

function ServiceChip({ label, position, Icon }) {
  return (
    <Html position={position} center distanceFactor={10} style={{ pointerEvents: 'none' }} zIndexRange={[0, 0]}>
      <div className="hero-chip">
        <span className="hero-chip-icon">
          <Icon size={12} strokeWidth={2.2} />
        </span>
        <span>{label}</span>
      </div>
    </Html>
  );
}

function HeroWorld({ compact, reduced }) {
  const clusterDefs = useMemo(() => {
    if (compact) {
      return [
        { position: [-3.5, -0.95, 0.45], scale: 0.72, rotation: 0.25, accent: '#22d3ee', racks: 2 },
        { position: [3.45, -0.9, -0.1], scale: 0.68, rotation: -0.35, accent: '#60a5fa', racks: 2 },
        { position: [-2.55, 1.08, -1.25], scale: 0.5, rotation: 0.5, accent: '#8b5cf6', racks: 2 },
        { position: [2.7, 1.0, -1.35], scale: 0.46, rotation: -0.55, accent: '#22d3ee', racks: 2 },
      ];
    }
    return [
      { position: [-4.6, -1.0, 0.75], scale: 1, rotation: 0.25, accent: '#22d3ee', racks: 2 },
      { position: [4.5, -1.05, -0.15], scale: 1, rotation: -0.35, accent: '#60a5fa', racks: 2 },
      { position: [-3.35, 1.48, -1.45], scale: 0.7, rotation: 0.55, accent: '#8b5cf6', racks: 2 },
      { position: [3.7, 1.35, -1.55], scale: 0.66, rotation: -0.5, accent: '#22d3ee', racks: 2 },
    ];
  }, [compact]);

  const links = useMemo(() => {
    const endpoints = [
      [-2.1, -0.12, 0.45],
      [2.3, -0.1, 0.15],
      [-1.3, 0.92, -0.45],
      [1.45, 0.95, -0.4],
    ];
    return clusterDefs.map((cluster, index) => {
      const [cx, cy, cz] = cluster.position;
      const start = [cx, cy + 0.82 * cluster.scale, cz + 0.2];
      const end = endpoints[index];
      const mid = [(start[0] + end[0]) / 2, Math.max(start[1], end[1]) + 0.65, (start[2] + end[2]) / 2 + 0.32];
      return { start, mid, end, color: cluster.accent, offset: index * 0.23 };
    });
  }, [clusterDefs]);

  return (
    <>
      {clusterDefs.map((cluster, index) => (
        <DataCenterCluster key={index} {...cluster} />
      ))}

      {links.map((link, index) => (
        <FiberLink key={index} {...link} />
      ))}

      <FloatingNode position={[-4.05, 1.95, -0.5]} color="#60a5fa" />
      <FloatingNode position={[4.15, 1.8, -0.7]} color="#22d3ee" size={0.13} />
      <FloatingNode position={[-3.95, -1.55, -0.8]} color="#8b5cf6" size={0.11} speed={2.6} />
      <FloatingNode position={[4.05, -1.5, -0.7]} color="#22d3ee" size={0.12} speed={1.8} />
    </>
  );
}

function CameraRig({ compact, reduced }) {
  useFrame(({ camera, pointer }, delta) => {
    const scroll = typeof window === 'undefined' ? 0 : Math.min(window.scrollY || 0, 1100);
    const baseZ = compact ? 19.5 : 13.2;
    const baseY = compact ? 0.5 : 0.8;
    const targetX = reduced ? 0 : pointer.x * (compact ? 0.22 : 0.68);
    const targetY = baseY + (reduced ? 0 : pointer.y * (compact ? 0.16 : 0.36)) - scroll * 0.0007;
    const targetZ = baseZ + scroll * (compact ? 0.0011 : 0.0014);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, targetX, 2.2, delta);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, targetY, 2.2, delta);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, targetZ, 2.2, delta);
    camera.lookAt(compact ? 0 : 1.25, compact ? -0.2 : 0.15, 0);
  });
  return null;
}

/* ------------------------------------------------------------------ */
/* Scene                                                               */
/* ------------------------------------------------------------------ */

export default function HeroScene({ compact = false, reduced = false }) {
  const dpr = compact ? [1, 1.25] : [1, 1.7];
  return (
    <Canvas
      className="hero-canvas-element"
      dpr={dpr}
      camera={{ position: compact ? [0, 0.5, 19.5] : [0, 0.8, 13.2], fov: 40, near: 0.1, far: 90 }}
      gl={{ antialias: !compact, alpha: true, powerPreference: 'high-performance' }}
    >
      <fog attach="fog" args={['#030712', 15, 36]} />
      <ambientLight intensity={0.55} color="#93c5fd" />
      <hemisphereLight args={['#60a5fa', '#0b1120', 0.85]} />
      <directionalLight position={[6, 8, 7]} intensity={2.3} color="#e0f2fe" />
      <pointLight position={[compact ? 0 : 3, 0.6, 3.2]} intensity={20} distance={15} decay={2} color="#22d3ee" />
      <pointLight position={[-3.5, 2.2, 2.2]} intensity={11} distance={14} decay={2} color="#8b5cf6" />

      <CameraRig compact={compact} reduced={reduced} />

      <group position={compact ? [0, -3.45, 0] : [3.45, 0.05, 0]} scale={compact ? 0.62 : 0.93}>
        <Cloud compact={compact} reduced={reduced} />
        <HoloRings />
        <HeroWorld compact={compact} reduced={reduced} />

        {!compact &&
          CHIPS.map((chip) => (
            <ServiceChip key={chip.label} label={chip.label} position={chip.position} Icon={chip.Icon} />
          ))}

        <Sparkles
          count={compact ? 22 : 64}
          scale={[9, 4.5, 4]}
          position={[0, 0.3, 0]}
          size={1.8}
          speed={reduced ? 0 : 0.22}
          color="#7dd3fc"
          opacity={0.5}
        />
      </group>
    </Canvas>
  );
}
