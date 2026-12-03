'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const WEEKS = 26;
const DAYS = 7;
const GAP = 1.18;
const LIME = new THREE.Color('#C6FF3D');
const DIM = new THREE.Color('#1C2414');

/** Deterministic pseudo-random contribution counts (same look on server & client). */
function buildCounts(seed = 7): number[] {
  const counts: number[] = [];
  let s = seed;
  for (let w = 0; w < WEEKS; w++) {
    for (let d = 0; d < DAYS; d++) {
      s = (s * 9301 + 49297) % 233280;
      const noise = s / 233280;
      // busier mid-week and towards recent weeks, like a real active profile
      const trend = 0.35 + 0.65 * (w / WEEKS);
      const weekday = d === 0 || d === 6 ? 0.45 : 1;
      counts.push(Math.round(noise * 9 * trend * weekday));
    }
  }
  return counts;
}

type BarsProps = { counts: number[]; animate: boolean };

function Bars({ counts, animate }: BarsProps) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const group = useRef<THREE.Group>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const start = useRef<number | null>(null);
  const { pointer, invalidate } = useThree();

  // Colour each bar once: empty days stay dark, busy days glow brighter lime.
  useEffect(() => {
    if (!mesh.current) return;
    const color = new THREE.Color();
    counts.forEach((count, i) => {
      color.copy(DIM).lerp(LIME, Math.min(1, count / 8));
      mesh.current!.setColorAt(i, color);
    });
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    invalidate();
  }, [counts, invalidate]);

  useFrame(({ clock }) => {
    if (!mesh.current || !group.current) return;
    const t = clock.getElapsedTime();
    if (start.current === null) start.current = t;
    const since = t - start.current;

    counts.forEach((count, i) => {
      const w = Math.floor(i / DAYS);
      const d = i % DAYS;
      // staggered rise-in from the oldest week to the newest
      const rise = animate ? Math.min(1, Math.max(0, (since - w * 0.035) / 0.9)) : 1;
      const eased = 1 - Math.pow(1 - rise, 3);
      const wave = animate ? Math.sin(t * 1.4 + w * 0.35 + d * 0.5) * 0.12 : 0;
      const height = Math.max(0.08, (0.15 + count * 0.34 + wave) * eased);

      dummy.position.set((w - WEEKS / 2) * GAP, height / 2, (d - DAYS / 2) * GAP);
      dummy.scale.set(1, height, 1);
      dummy.updateMatrix();
      mesh.current!.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;

    // ease the whole skyline toward the mouse for a parallax feel
    const targetY = -0.55 + pointer.x * 0.25;
    const targetX = 0.18 + pointer.y * -0.08;
    group.current.rotation.y += (targetY - group.current.rotation.y) * 0.05;
    group.current.rotation.x += (targetX - group.current.rotation.x) * 0.05;
  });

  return (
    <group ref={group} rotation={[0.18, -0.55, 0]} position={[0, -1.6, 0]}>
      <instancedMesh ref={mesh} args={[undefined, undefined, counts.length]}>
        <boxGeometry args={[0.84, 1, 0.84]} />
        <meshStandardMaterial
          vertexColors
          roughness={0.35}
          metalness={0.15}
          emissive={LIME}
          emissiveIntensity={0.1}
        />
      </instancedMesh>
      {/* faint floor so bars read as standing on a surface */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <planeGeometry args={[WEEKS * GAP + 4, DAYS * GAP + 4]} />
        <meshStandardMaterial color="#0A0D07" roughness={1} />
      </mesh>
    </group>
  );
}

export type ContributionSkylineProps = {
  /** Optional real contribution counts (row-major week x day). */
  counts?: number[];
  className?: string;
};

export default function ContributionSkyline({ counts, className }: ContributionSkylineProps) {
  const data = useMemo(
    () => (counts && counts.length >= WEEKS * DAYS ? counts.slice(-WEEKS * DAYS) : buildCounts()),
    [counts]
  );

  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return (
    <div className={className} aria-hidden="true">
      <Canvas
        // 'demand' renders a single still frame when the user prefers reduced motion
        frameloop={reduceMotion ? 'demand' : 'always'}
        dpr={[1, 1.5]}
        camera={{ position: [0, 12, 30], fov: 34 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#050605']} />
        <fog attach="fog" args={['#050605', 18, 42]} />
        <ambientLight intensity={0.35} />
        <directionalLight position={[8, 14, 6]} intensity={1.6} color="#F4FFD9" />
        <pointLight position={[-10, 6, -6]} intensity={40} color="#C6FF3D" distance={30} />
        <Bars counts={data} animate={!reduceMotion} />
      </Canvas>
    </div>
  );
}
