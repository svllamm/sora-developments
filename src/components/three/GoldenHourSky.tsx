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

    if (uSkipOutput < 0.5) {
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  }
`;

export interface SkyPalette {
  zenith: string;
  mid: string;
  horizon: string;
  ground: string;
  sunGlow: string;
  sunDir: [number, number, number];
}

export const SKY_PRESETS: Record<"tower" | "cantilever" | "about", SkyPalette> = {
  tower: {
    zenith: "#261624",
    mid: "#5E394A",
    horizon: "#F0A875",
    ground: "#3D2837",
    sunGlow: "#F6C399",
    sunDir: [14, 5.5, -10],
  },
  cantilever: {
    // Deeper high-ridge twilight plum with crisper pale-peach horizon glow
    zenith: "#1D121C",
    mid: "#4B3042",
    horizon: "#E8AC82",
    ground: "#2F1E2B",
    sunGlow: "#F2C6A0",
    sunDir: [16, 4.8, 7],
  },
  about: {
    zenith: "#2C1B29",
    mid: "#634050",
    horizon: "#DDA07A",
    ground: "#3E2937",
    sunGlow: "#F0BFA0",
    sunDir: [10, 6.5, -10],
  },
};

interface GoldenHourSkyProps {
  bloomActive: boolean;
  palette?: SkyPalette;
}

/**
 * Authored regional gradient sky dome shared across SORA projects & routes.
 * Strictly zero volumetric clouds.
 */
export function GoldenHourSky({
  bloomActive,
  palette = SKY_PRESETS.tower,
}: GoldenHourSkyProps) {
  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenith: { value: new THREE.Color(palette.zenith) },
        uMid: { value: new THREE.Color(palette.mid) },
        uHorizon: { value: new THREE.Color(palette.horizon) },
        uGround: { value: new THREE.Color(palette.ground) },
        uSunDir: { value: new THREE.Vector3(...palette.sunDir).normalize() },
        uSunGlow: { value: new THREE.Color(palette.sunGlow) },
        uSkipOutput: { value: bloomActive ? 1.0 : 0.0 },
      },
    });
  }, [palette, bloomActive]);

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
