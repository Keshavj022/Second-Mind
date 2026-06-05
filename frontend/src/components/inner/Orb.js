"use client";

import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import * as THREE from "three";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { TWIN_META, TWIN_PHASE } from "@/lib/twins";
import { makeShadowMaterial } from "./shadowMaterial";

/**
 * A single twin as a layered celestial body (the "Avatar"), ported from
 * `Design elements/Second Mind - Twins.html`:
 *
 *   ground aura disc → outer bloom-halo sphere → [translucent physical shell
 *   (best/present) OR noise-displaced fragment shell (shadow)] → wireframe
 *   mid-shell → emissive core (toneMapped:false, blooms hot) → inner halo →
 *   orbiting Sparkles.
 *
 * Driven by real twin state: weight → overall scale + core brightness;
 * momentum → breath rate + rotation speed. Each twin has its own breath rhythm
 * (Best slow/steady, Present quicker + a faint wobble, Shadow fast + arrhythmic).
 * Honors reduced motion (freezes breath/rotation/particles).
 */
export function Orb({
  twin,
  weight = 0.4,
  momentum = 0,
  position = [0, 0.25, 0],
  interactive = false,
  onSelect,
}) {
  const reduced = useReducedMotion();
  const cfg = TWIN_META[twin].orb;
  const phase = TWIN_PHASE[twin] ?? 0;

  const groupRef = useRef(null);
  const innerRef = useRef(null);
  const coreRef = useRef(null);
  const wireRef = useRef(null);
  const shellRef = useRef(null);
  const haloRef = useRef(null);
  const haloMatRef = useRef(null);
  const [hovered, setHovered] = useState(false);

  const shadowMat = useMemo(
    () => (cfg.fragment ? makeShadowMaterial(cfg.mid, cfg.outer) : null),
    [cfg.fragment, cfg.mid, cfg.outer],
  );

  // weight → static scale + core brightness; clamp so an empty/quiet twin still reads.
  const w = Math.max(0, Math.min(1, weight));
  const weightScale = 0.82 + w * 0.42;
  const coreIntensity = cfg.coreIntensity * (0.6 + w * 0.7);
  const mom = Math.max(-1, Math.min(1, momentum));

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime + phase;
    const hover = hovered ? 1.07 : 1;

    if (groupRef.current) groupRef.current.scale.setScalar(weightScale * hover);

    if (reduced) {
      // Frozen but present: hold a calm shape, keep the shadow shader still.
      if (coreRef.current) coreRef.current.scale.setScalar(1);
      if (shadowMat) shadowMat.uniforms.uTime.value = 0;
      return;
    }

    // momentum gently quickens breath + spin (rising twin feels more alive).
    const breathSpeed = cfg.breathSpeed * (1 + Math.abs(mom) * 0.6);
    const rotSpeed = cfg.rotSpeed * (1 + mom * 0.8);

    if (innerRef.current) innerRef.current.rotation.y += delta * rotSpeed;
    if (groupRef.current && cfg.wobble > 0) {
      groupRef.current.rotation.x = Math.sin(t * 1.2) * cfg.wobble;
      groupRef.current.rotation.z = Math.cos(t * 0.85) * cfg.wobble * 0.55;
    }

    let breath;
    if (cfg.fragment) {
      const b1 = Math.sin(t * breathSpeed * 1.8);
      const b2 = Math.sin(t * breathSpeed * 3.1 + 0.7);
      breath = 1 + (b1 * 0.55 + b2 * 0.45) * cfg.breathAmp;
    } else {
      breath = 1 + Math.sin(t * breathSpeed * 1.6) * cfg.breathAmp;
    }

    if (coreRef.current) coreRef.current.scale.setScalar(breath);
    if (wireRef.current) {
      wireRef.current.scale.setScalar(1 + (breath - 1) * 0.55);
      wireRef.current.rotation.y -= delta * 0.32;
      wireRef.current.rotation.x += delta * 0.12;
    }
    if (shellRef.current) shellRef.current.scale.setScalar(1 + (breath - 1) * 0.4);
    if (haloRef.current) {
      const haloPulse = 1 + Math.sin(t * breathSpeed * 1.3) * cfg.breathAmp * 1.4;
      haloRef.current.scale.setScalar(haloPulse);
      if (haloMatRef.current) {
        haloMatRef.current.opacity = cfg.haloOpacity + Math.sin(t * breathSpeed * 1.3) * 0.04;
      }
    }
    if (shadowMat) shadowMat.uniforms.uTime.value = t;
  });

  const handlers = interactive
    ? {
        onPointerOver: (e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        },
        onPointerOut: () => {
          setHovered(false);
          document.body.style.cursor = "auto";
        },
        onClick: onSelect ? (e) => (e.stopPropagation(), onSelect(twin)) : undefined,
      }
    : {};

  return (
    <group ref={groupRef} position={position}>
      {/* invisible hit target so the whole orb (not just the small core) is clickable */}
      {interactive && (
        <mesh {...handlers} visible={false}>
          <sphereGeometry args={[1.5, 16, 16]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* ground aura — a flat glowing disc the orb floats above */}
      <mesh position={[0, -1.45, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={[0.5, 1.7, 64]} />
        <meshBasicMaterial
          color={cfg.glow}
          transparent
          opacity={0.12}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, -1.44, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <circleGeometry args={[0.55, 64]} />
        <meshBasicMaterial
          color={cfg.glow}
          transparent
          opacity={0.22}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* outermost bloom halo */}
      <mesh ref={haloRef} raycast={() => null}>
        <sphereGeometry args={[1.65, 32, 32]} />
        <meshBasicMaterial
          ref={haloMatRef}
          color={cfg.glow}
          transparent
          opacity={cfg.haloOpacity}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* rotation-only inner group so wobble doesn't double-rotate */}
      <group ref={innerRef}>
        {/* outer shell — translucent glass body, or the Shadow's fragment shell */}
        {cfg.fragment ? (
          <mesh material={shadowMat} raycast={() => null}>
            <icosahedronGeometry args={[1.05, 6]} />
          </mesh>
        ) : (
          <mesh ref={shellRef} raycast={() => null}>
            <sphereGeometry args={[1.0, 64, 64]} />
            <meshPhysicalMaterial
              color={cfg.outer}
              transmission={0.85}
              roughness={0.18}
              thickness={1.2}
              ior={1.35}
              transparent
              opacity={0.55}
              emissive={cfg.outer}
              emissiveIntensity={0.35}
              depthWrite={false}
            />
          </mesh>
        )}

        {/* wireframe mid-shell */}
        <mesh ref={wireRef} raycast={() => null}>
          <icosahedronGeometry args={[0.78, 2]} />
          <meshBasicMaterial
            color={cfg.mid}
            wireframe
            transparent
            opacity={cfg.fragment ? 0.28 : 0.38}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* emissive core — the heart; toneMapped:false so it punches through bloom */}
        <mesh ref={coreRef} raycast={() => null}>
          <sphereGeometry args={[0.42, 48, 48]} />
          <meshStandardMaterial
            color={cfg.core}
            emissive={cfg.core}
            emissiveIntensity={coreIntensity}
            roughness={0.2}
            metalness={0}
            toneMapped={false}
          />
        </mesh>

        {/* tiny inner halo inside the shell */}
        <mesh raycast={() => null}>
          <sphereGeometry args={[0.6, 32, 32]} />
          <meshBasicMaterial
            color={cfg.mid}
            transparent
            opacity={cfg.fragment ? 0.15 : 0.22}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* orbiting particles */}
      <Sparkles
        count={cfg.particleCount}
        scale={cfg.particleScale}
        size={cfg.fragment ? 2.6 : 3.6}
        speed={reduced ? 0 : cfg.fragment ? 0.65 : 0.32}
        opacity={cfg.fragment ? 0.7 : 0.85}
        color={cfg.particleColor}
        noise={cfg.fragment ? 1.4 : 0.6}
      />
    </group>
  );
}
