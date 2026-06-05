"use client";

import { Suspense } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { KernelSize } from "postprocessing";
import * as THREE from "three";
import { useReducedMotion } from "@/hooks/useReducedMotion";

/** Ultra-subtle cinematic camera drift — never moves the trio out of frame. */
function CameraDrift({ lookAtY = 0.25 }) {
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    state.camera.position.x = Math.sin(t * 0.07) * 0.18;
    state.camera.position.y = 0.35 + Math.sin(t * 0.05) * 0.08;
    state.camera.lookAt(0, lookAtY, 0);
  });
  return null;
}

/**
 * Shared cosmic stage for the orbs (ported from the Twins mockup): deep linear
 * fog, a drifting 3500-star field, low ambient + FOUR colored point lights
 * (white key + green/blue/red so each twin gets its own rim light), a Bloom pass
 * (the emissive cores + additive halos bleed light), and a soft vignette.
 * Used by the Home OrbField (3 orbs), the Twins constellation, and TwinDetail (1 orb).
 */
export function OrbCanvas({
  children,
  cameraZ = 8.6,
  fov = 42,
  drift = true,
  stars = true,
  lookAtY = 0.25,
  className = "h-full w-full",
}) {
  const reduced = useReducedMotion();
  return (
    <Canvas
      className={className}
      dpr={[1, 1.9]}
      camera={{ position: [0, 0.35, cameraZ], fov, near: 0.1, far: 200 }}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      onCreated={({ scene }) => {
        scene.fog = new THREE.Fog(new THREE.Color("#050510"), 12, 30);
      }}
    >
      <ambientLight intensity={0.22} />
      <pointLight position={[0, 4, 5]} intensity={0.55} color="#ffffff" />
      <pointLight position={[-7, -1, 3]} intensity={0.35} color="#b8e0a3" />
      <pointLight position={[0, -1, 3]} intensity={0.3} color="#7fb9d4" />
      <pointLight position={[7, -1, 3]} intensity={0.35} color="#c4554d" />

      <Suspense fallback={null}>
        {stars && (
          <Stars
            radius={120}
            depth={60}
            count={reduced ? 1500 : 3500}
            factor={3.2}
            saturation={0}
            fade
            speed={reduced ? 0 : 0.35}
          />
        )}
        {children}
      </Suspense>

      {drift && !reduced && <CameraDrift lookAtY={lookAtY} />}

      <EffectComposer multisampling={4}>
        <Bloom
          mipmapBlur
          intensity={reduced ? 0.7 : 1.3}
          luminanceThreshold={0.2}
          luminanceSmoothing={0.9}
          kernelSize={KernelSize.LARGE}
        />
        <Vignette eskil={false} offset={0.3} darkness={0.75} />
      </EffectComposer>
    </Canvas>
  );
}
