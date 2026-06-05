"use client";

import * as THREE from "three";

/**
 * The Shadow twin's "fragmenting" body — a custom GLSL ShaderMaterial that
 * vertex-displaces an icosahedron by value-noise so it writhes/withers instead
 * of breathing cleanly. Ported from `Design elements/Second Mind - Twins.html`.
 * Additive, double-sided, depth-write off so it reads as a translucent shell.
 * Drive `uniforms.uTime` each frame.
 */
export function makeShadowMaterial(midColor, outerColor) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(midColor) },
      uColor2: { value: new THREE.Color(outerColor) },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vNoise;

      float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
      float vnoise(vec3 p){
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f*f*(3.0-2.0*f);
        float n = mix(mix(mix(hash(i+vec3(0,0,0)), hash(i+vec3(1,0,0)), f.x),
                          mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
                      mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x),
                          mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z);
        return n*2.0 - 1.0;
      }

      void main() {
        vec3 p = position;
        float t = uTime * 0.35;
        float n1 = vnoise(p * 2.2 + vec3(t, t*0.7, t*1.3));
        float n2 = vnoise(p * 4.5 - vec3(t*0.5, t, t*0.3));
        float n  = n1 * 0.7 + n2 * 0.3;
        vNoise = n;
        p += normal * n * 0.16;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vView = -mv.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uColor2;
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vNoise;
      void main() {
        vec3 V = normalize(vView);
        float fres = pow(1.0 - max(dot(normalize(vNormal), V), 0.0), 2.2);
        vec3 col = mix(uColor, uColor2, vNoise * 0.5 + 0.5);
        col = col * (0.35 + fres * 1.5);
        float a = 0.45 * (0.35 + fres * 0.95);
        gl_FragColor = vec4(col, a);
      }
    `,
  });
}
