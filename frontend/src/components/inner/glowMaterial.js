"use client";

import * as THREE from "three";
import { shaderMaterial } from "@react-three/drei";
import { extend } from "@react-three/fiber";

/**
 * Fresnel glow shader — the volumetric halo around each orb. Rendered on spheres slightly
 * larger than the core with BackSide + AdditiveBlending + depthWrite off, so the fresnel
 * term lights up the silhouette and bleeds outward. Picked up by the Bloom pass, this is
 * what makes an orb read as a glowing celestial body rather than a flat ball.
 */
export const GlowMaterial = shaderMaterial(
  {
    uColor: new THREE.Color("#ffffff"),
    uIntensity: 1.0,
    uPower: 3.0,
    uTime: 0,
  },
  /* glsl vertex */ `
    varying vec3 vNormal;
    varying vec3 vView;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vNormal = normalize(normalMatrix * normal);
      vView = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }
  `,
  /* glsl fragment */ `
    uniform vec3 uColor;
    uniform float uIntensity;
    uniform float uPower;
    uniform float uTime;
    varying vec3 vNormal;
    varying vec3 vView;
    void main() {
      float fres = pow(1.0 - abs(dot(vNormal, vView)), uPower);
      float shimmer = 0.92 + 0.08 * sin(uTime * 0.7);
      float a = clamp(fres * uIntensity * shimmer, 0.0, 1.0);
      gl_FragColor = vec4(uColor * fres * uIntensity * shimmer, a);
    }
  `,
);

// Register <glowMaterial> as a JSX intrinsic in R3F's catalog.
extend({ GlowMaterial });
