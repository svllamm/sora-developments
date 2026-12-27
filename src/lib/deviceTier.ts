export type DeviceTier = "high" | "mid" | "low";

export interface HardwareProfile {
  tier: DeviceTier;
  webglSupported: boolean;
  isTouchDevice: boolean;
  initialDpr: number;
  maxDpr: number;
  shadowMapSize: number;
  rendererName: string;
}

interface NavigatorWithMemory extends Navigator {
  deviceMemory?: number;
}

const SOFTWARE_RENDERER_PATTERN = /swiftshader|llvmpipe|software|mesa offscreen/i;

export function detectHardwareProfile(): HardwareProfile {
  if (typeof window === "undefined") {
    return {
      tier: "mid",
      webglSupported: true,
      isTouchDevice: false,
      initialDpr: 1,
      maxDpr: 1.5,
      shadowMapSize: 1024,
      rendererName: "ssr",
    };
  }

  // Check API availability without creating/losing a throwaway WebGL context on startup.
  // Detailed GPU renderer inspection runs inside <Canvas onCreated> on the real context.
  const webglSupported =
    typeof window.WebGL2RenderingContext !== "undefined" ||
    typeof window.WebGLRenderingContext !== "undefined";

  const isTouchDevice =
    window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;

  if (!webglSupported) {
    return {
      tier: "low",
      webglSupported: false,
      isTouchDevice,
      initialDpr: 1,
      maxDpr: 1,
      shadowMapSize: 0,
      rendererName: "unsupported",
    };
  }

  const nav = navigator as NavigatorWithMemory;
  const cores = typeof nav.hardwareConcurrency === "number" ? nav.hardwareConcurrency : 4;
  // Per spec: if deviceMemory is unavailable (Safari/iOS/Firefox), assume mid rather than low.
  const memory = typeof nav.deviceMemory === "number" ? nav.deviceMemory : undefined;

  const isHighDesktop =
    !isTouchDevice && cores >= 8 && memory !== undefined && memory >= 8;

  if (isHighDesktop) {
    return {
      tier: "high",
      webglSupported: true,
      isTouchDevice,
      initialDpr: Math.min(window.devicePixelRatio || 1, 2),
      maxDpr: 2,
      shadowMapSize: 2048,
      rendererName: "pending-context",
    };
  }

  // Default for mid-range mobile and browsers without deviceMemory: full 3D at balanced cost.
  return {
    tier: "mid",
    webglSupported: true,
    isTouchDevice,
    initialDpr: Math.min(window.devicePixelRatio || 1, 1.5),
    maxDpr: 1.5,
    shadowMapSize: 1024,
    rendererName: "pending-context",
  };
}

export function isSoftwareRenderer(rendererName: string): boolean {
  return SOFTWARE_RENDERER_PATTERN.test(rendererName);
}
