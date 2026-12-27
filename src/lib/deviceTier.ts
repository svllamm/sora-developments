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

  let webglSupported = false;
  let rendererName = "unknown";

  try {
    const canvas = document.createElement("canvas");
    const gl =
      (canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) as WebGL2RenderingContext | null) ||
      (canvas.getContext("webgl", { failIfMajorPerformanceCaveat: false }) as WebGLRenderingContext | null);

    if (gl) {
      webglSupported = true;
      const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
      if (debugInfo) {
        rendererName = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) ?? "unknown");
      }
      // Explicitly release the probe context so mobile browsers don't exhaust context slots.
      const loseExt = gl.getExtension("WEBGL_lose_context");
      if (loseExt) loseExt.loseContext();
    }
  } catch {
    webglSupported = false;
  }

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
      rendererName,
    };
  }

  const nav = navigator as NavigatorWithMemory;
  const cores = typeof nav.hardwareConcurrency === "number" ? nav.hardwareConcurrency : 4;
  // Per spec: if deviceMemory is unavailable (Safari/iOS/Firefox), assume mid rather than low.
  const memory = typeof nav.deviceMemory === "number" ? nav.deviceMemory : undefined;
  const isSoftwareGpu = SOFTWARE_RENDERER_PATTERN.test(rendererName);

  // Only classify as "low" when hardware is genuinely constrained (software GPU + minimal cores).
  if (isSoftwareGpu && cores <= 2) {
    return {
      tier: "low",
      webglSupported: true,
      isTouchDevice,
      initialDpr: 1,
      maxDpr: 1,
      shadowMapSize: 512,
      rendererName,
    };
  }

  const isHighDesktop =
    !isTouchDevice &&
    !isSoftwareGpu &&
    cores >= 8 &&
    memory !== undefined &&
    memory >= 8;

  if (isHighDesktop) {
    return {
      tier: "high",
      webglSupported: true,
      isTouchDevice,
      initialDpr: Math.min(window.devicePixelRatio || 1, 2),
      maxDpr: 2,
      shadowMapSize: 2048,
      rendererName,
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
    rendererName,
  };
}
