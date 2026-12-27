"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { detectHardwareProfile, isSoftwareRenderer } from "@/lib/deviceTier";
import { useSceneStore } from "@/store/useSceneStore";
import { CanvasErrorBoundary } from "./CanvasErrorBoundary";
import { DevFpsCounter, PerfProbe } from "./DevFpsCounter";
import { Plinth } from "./Plinth";
import { SceneController } from "./SceneController";
import { BuildingSwitch } from "./buildings/BuildingSwitch";
import { getDefaultProject, getProjectBySlug } from "@/data";
import { isSoraGoldenMode } from "@/lib/themeScope";
import { StaticFallback } from "@/components/ui/StaticFallback";

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * Single persistent <Canvas> mounted once in RootLayout.
 * Uses frameloop="demand" so idle states consume zero continuous GPU frames.
 * Mid-range mobile renders full 3D; StaticFallback activates only for WebGL loss or genuinely low hardware.
 */
export function PersistentCanvas() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  const deviceTier = useSceneStore((s) => s.deviceTier);
  const webglSupported = useSceneStore((s) => s.webglSupported);
  const contextLost = useSceneStore((s) => s.contextLost);
  const effectiveDpr = useSceneStore((s) => s.effectiveDpr);
  const maxDpr = useSceneStore((s) => s.maxDpr);
  const routeMode = useSceneStore((s) => s.routeMode);
  const activeProjectSlug = useSceneStore((s) => s.activeProjectSlug);

  const activeProject =
    routeMode === "projects" || routeMode === "project-detail"
      ? getProjectBySlug(activeProjectSlug) ?? getDefaultProject()
      : getDefaultProject();
  const goldenMode = isSoraGoldenMode(routeMode, activeProjectSlug);

  const applyHardwareProfile = useSceneStore((s) => s.applyHardwareProfile);
  const setReducedMotion = useSceneStore((s) => s.setReducedMotion);
  const setEffectiveDpr = useSceneStore((s) => s.setEffectiveDpr);
  const setPerfStatus = useSceneStore((s) => s.setPerfStatus);
  const setContextLost = useSceneStore((s) => s.setContextLost);

  useEffect(() => {
    const profile = detectHardwareProfile();
    applyHardwareProfile(profile);

    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(motionMq.matches);

    const handleMotionChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches);
    };
    motionMq.addEventListener("change", handleMotionChange);
    return () => motionMq.removeEventListener("change", handleMotionChange);
  }, [applyHardwareProfile, setReducedMotion]);

  if (!mounted) {
    return (
      <div
        className="fixed inset-0 z-0 bg-paper"
        aria-hidden="true"
      />
    );
  }

  if (!webglSupported || contextLost || deviceTier === "low") {
    const reason = !webglSupported
      ? "webgl-unsupported"
      : contextLost
      ? "context-lost"
      : "low-hardware";
    return (
      <>
        <StaticFallback reason={reason} />
        <DevFpsCounter />
      </>
    );
  }

  // In Phase 1A (Home), canvas never steals touch/scroll from DOM.
  // Phase 1B enables pointer events on /projects/[slug].
  const interactive = routeMode === "project-detail";

  return (
    <>
      <div
        className={`fixed inset-0 z-0 h-dvh w-full ${
          interactive ? "pointer-events-auto touch-none" : "pointer-events-none"
        }`}
        aria-hidden={!interactive}
      >
        <CanvasErrorBoundary>
          <Canvas
            frameloop="demand"
            shadows="percentage"
            dpr={effectiveDpr}
            camera={{ position: [0.05, 14.2, 2.35], fov: 38, near: 0.1, far: 120 }}
            gl={{
              antialias: true,
              alpha: false,
              powerPreference: "high-performance",
              preserveDrawingBuffer: false,
              toneMappingExposure: 1.04,
            }}
            onCreated={({ gl, invalidate }) => {
              const dom = gl.domElement;
              const onLost = (e: Event) => {
                e.preventDefault();
                setContextLost(true);
              };
              const onRestored = () => {
                setContextLost(false);
                invalidate();
              };
              dom.addEventListener("webglcontextlost", onLost, false);
              dom.addEventListener("webglcontextrestored", onRestored, false);

              // Inspect real WebGL GPU renderer without creating a throwaway context
              try {
                const rawGl = gl.getContext();
                const debugInfo = rawGl.getExtension("WEBGL_debug_renderer_info");
                const gpuName = debugInfo
                  ? String(rawGl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) ?? "unknown")
                  : "unknown";
                const cores = typeof navigator.hardwareConcurrency === "number" ? navigator.hardwareConcurrency : 4;
                if (isSoftwareRenderer(gpuName) && cores <= 2) {
                  applyHardwareProfile({
                    tier: "low",
                    webglSupported: true,
                    isTouchDevice: window.matchMedia("(pointer: coarse)").matches,
                    initialDpr: 1,
                    maxDpr: 1,
                    shadowMapSize: 512,
                    rendererName: gpuName,
                  });
                }
              } catch {
                // Keep default mid/high profile if debug extension is restricted
              }

              // Guarantee the initial floorplan renders immediately on load under frameloop="demand"
              invalidate();
              requestAnimationFrame(() => invalidate());
            }}
          >
            <PerformanceMonitor
              onIncline={() => {
                setPerfStatus("inclined");
                setEffectiveDpr(Math.min(maxDpr, +(effectiveDpr + 0.25).toFixed(2)));
              }}
              onDecline={() => {
                setPerfStatus("declined");
                setEffectiveDpr(Math.max(1, +(effectiveDpr - 0.25).toFixed(2)));
              }}
              onFallback={() => {
                setPerfStatus("fallback");
                setEffectiveDpr(1);
              }}
            >
              <SceneController />
              <Plinth
                color={goldenMode ? "#C7B09E" : activeProject.lighting.plinthColor}
                edgeColor={goldenMode ? "#32212F" : activeProject.lighting.edgeColor}
                shadowOpacity={goldenMode ? 0.24 : activeProject.archetype === "cantilever" ? 0.3 : 0.18}
                fullBleed={goldenMode}
              />
              <BuildingSwitch />
              {process.env.NODE_ENV === "development" && <PerfProbe />}
            </PerformanceMonitor>
          </Canvas>
        </CanvasErrorBoundary>
      </div>

      <DevFpsCounter />
    </>
  );
}
