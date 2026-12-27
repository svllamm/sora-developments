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
  uniform vec3 uCloudTint;
  uniform float uCloudStrength;
  uniform float uStarStrength;
  uniform float uSkipOutput;
  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float val = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      val += amp * noise(p);
      p = p * 2.04 + vec2(3.7, 1.9);
      amp *= 0.5;
    }
    return val;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -1.0, 1.0);

    vec3 sky;
    if (h >= 0.0) {
      float tLow = smoothstep(0.0, 0.17, h);
      float tHigh = smoothstep(0.11, 0.48, h);
      sky = mix(uHorizon, uMid, tLow);
      sky = mix(sky, uZenith, tHigh);
    } else {
      sky = mix(uHorizon, uGround, smoothstep(0.0, -0.35, h));
    }

    // Subtle soft atmospheric horizon glow from the fading dusk sun
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float halo = pow(sunDot, 7.0) * 0.2 + pow(sunDot, 36.0) * 0.14;
    sky += uSunGlow * halo;

    // Lightweight painted wispy dusk clouds (2D dome FBM — zero volumetric raymarching)
    if (uCloudStrength > 0.01 && h > 0.02) {
      vec2 cloudUv = dir.xz / (h + 0.24) * vec2(1.25, 1.85) + vec2(1.8, -0.6);
      float n = fbm(cloudUv * 1.15);
      float n2 = fbm(cloudUv * 2.5 + vec2(5.2, 2.8));
      float cloudMask = smoothstep(0.38, 0.72, n * 0.68 + n2 * 0.32);
      float horizonFade = smoothstep(0.02, 0.12, h) * (1.0 - smoothstep(0.42, 0.8, h));
      float alpha = cloudMask * horizonFade * uCloudStrength;
      vec3 litCloud = mix(uCloudTint, uSunGlow * 0.78, pow(sunDot, 2.2) * 0.4 + (1.0 - smoothstep(0.04, 0.24, h)) * 0.42);
      sky = mix(sky, litCloud, alpha);
    }

    // Subtle crisp pinprick twilight stars high near the zenith
    if (uStarStrength > 0.01 && h > 0.16) {
      vec2 starGrid = floor((dir.xz / (h + 0.2)) * 95.0);
      float rnd = hash21(starGrid);
      if (rnd > 0.992) {
        vec2 cellUv = fract((dir.xz / (h + 0.2)) * 95.0) - 0.5;
        float dist = length(cellUv);
        float twinkle = smoothstep(0.32, 0.02, dist) * smoothstep(0.16, 0.42, h);
        sky += vec3(0.95, 0.88, 0.84) * twinkle * uStarStrength * ((rnd - 0.992) * 120.0);
      }
    }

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
  cloudTint?: string;
  cloudStrength?: number;
  starStrength?: number;
}

export const SKY_PRESETS: Record<"duskHero" | "tower" | "cantilever" | "about", SkyPalette> = {
  duskHero: {
    // Rich moody plum twilight (#1C121B) with visible soft wispy clouds & faint zenith stars
    zenith: "#140D14",
    mid: "#261826",
    horizon: "#4E3040",
    ground: "#181018",
    sunGlow: "#D98A62",
    sunDir: [16, 3.8, -14],
    cloudTint: "#4E3548",
    cloudStrength: 0.62,
    starStrength: 0.52,
  },
  tower: {
    zenith: "#140D14",
    mid: "#2B1B29",
    horizon: "#523240",
    ground: "#181018",
    sunGlow: "#E5986D",
    sunDir: [14, 4.4, -10],
    cloudTint: "#4A3142",
    cloudStrength: 0.36,
    starStrength: 0.35,
  },
  cantilever: {
    zenith: "#140D14",
    mid: "#2B1B2A",
    horizon: "#5A3844",
    ground: "#181018",
    sunGlow: "#E5A074",
    sunDir: [16, 4.4, 7],
    cloudTint: "#4E3445",
    cloudStrength: 0.45,
    starStrength: 0.4,
  },
  about: {
    zenith: "#2C1B29",
    mid: "#634050",
    horizon: "#DDA07A",
    ground: "#3E2937",
    sunGlow: "#F0BFA0",
    sunDir: [10, 6.5, -10],
    cloudTint: "#6E4A59",
    cloudStrength: 0.18,
    starStrength: 0.1,
  },
};

interface GoldenHourSkyProps {
  bloomActive: boolean;
  palette?: SkyPalette;
}

/**
 * Authored twilight sky dome with lightweight 2D FBM wispy clouds and subtle zenith stars.
 * Zero volumetric raymarching — fast on both desktop and mid-range mobile.
 */
export function GoldenHourSky({
  bloomActive,
  palette = SKY_PRESETS.duskHero,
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
        uCloudTint: { value: new THREE.Color(palette.cloudTint ?? "#3E2939") },
        uCloudStrength: { value: palette.cloudStrength ?? 0.35 },
        uStarStrength: { value: palette.starStrength ?? 0.3 },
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
      scale={[88, 88, 88]}
      raycast={() => null}
      renderOrder={-10}
    >
      <sphereGeometry args={[1, 24, 16]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}
