'use client';

import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/** A slowly turning lime wireframe knot with a solid dark core - used on auth pages. */
function Core({ animate }: { animate: boolean }) {
  const outer = useRef<THREE.Mesh>(null);
  const inner = useRef<THREE.Mesh>(null);

  useFrame(({ clock, pointer }) => {
    if (!animate || !outer.current || !inner.current) return;
    const t = clock.getElapsedTime();
    outer.current.rotation.x = t * 0.18 + pointer.y * 0.3;
    outer.current.rotation.y = t * 0.24 + pointer.x * 0.4;
    inner.current.rotation.y = -t * 0.3;
    outer.current.position.y = Math.sin(t * 0.9) * 0.15;
  });

  return (
    <group>
      <mesh ref={outer}>
        <torusKnotGeometry args={[1.5, 0.42, 180, 18]} />
        <meshBasicMaterial color="#C6FF3D" wireframe transparent opacity={0.55} />
      </mesh>
      <mesh ref={inner} scale={0.82}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial
          color="#0E100C"
          emissive="#C6FF3D"
          emissiveIntensity={0.25}
          flatShading
          roughness={0.4}
        />
      </mesh>
    </group>
  );
}

export default function FloatingCore({ className }: { className?: string }) {
  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return (
    <div className={className} aria-hidden="true">
      <Canvas
        frameloop={reduceMotion ? 'demand' : 'always'}
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 6.5], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.4} />
        <pointLight position={[4, 4, 4]} intensity={30} color="#C6FF3D" />
        <Core animate={!reduceMotion} />
      </Canvas>
    </div>
  );
}
