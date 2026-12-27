"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";

const VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform vec3 uSunDir;
  uniform vec3 uSunGlow;
  uniform float uSkipOutput;
  varying vec3 vWorldDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -1.0, 1.0);

    vec3 sky;
    if (h >= 0.0) {
      float tLow = smoothstep(0.0, 0.16, h);
      float tHigh = smoothstep(0.11, 0.46, h);
      sky = mix(uHorizon, uMid, tLow);
      sky = mix(sky, uZenith, tHigh);
    } else {
      sky = mix(uHorizon, uGround, smoothstep(0.0, -0.35, h));
    }

    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float halo = pow(sunDot, 10.0) * 0.24 + pow(sunDot, 42.0) * 0.16;
    sky += uSunGlow * halo;

    gl_FragColor = vec4(sky, 1.0);

    // Avoid double tone-mapping when EffectComposer + OutputPass owns final output (desktop bloom)
    if (uSkipOutput < 0.5) {
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  }
`;

interface GoldenHourSkyProps {
  bloomActive: boolean;
  sunDirection?: [number, number, number];
}

/**
 * Authored regional golden-hour gradient sky dome for Sora One.
 * Plum zenith (#32212F) -> Dusty mauve -> Warm apricot horizon (#F0A875).
 * Strictly zero volumetric clouds.
 */
export function GoldenHourSky({
  bloomActive,
  sunDirection = [14, 5.5, -10],
}: GoldenHourSkyProps) {
  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenith: { value: new THREE.Color("#261624") },
        uMid: { value: new THREE.Color("#5E394A") },
        uHorizon: { value: new THREE.Color("#F0A875") },
        uGround: { value: new THREE.Color("#3D2837") },
        uSunDir: { value: new THREE.Vector3(...sunDirection).normalize() },
        uSunGlow: { value: new THREE.Color("#F6C399") },
        uSkipOutput: { value: bloomActive ? 1.0 : 0.0 },
      },
    });
  }, [sunDirection, bloomActive]);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  return (
    <mesh
      name="golden-hour-sky-dome"
      scale={[85, 85, 85]}
      raycast={() => null}
      renderOrder={-10}
    >
      <sphereGeometry args={[1, 24, 16]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}
