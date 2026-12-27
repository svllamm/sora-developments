"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { detectHardwareProfile } from "@/lib/deviceTier";
import { useSceneStore } from "@/store/useSceneStore";
import { DevFpsCounter, PerfProbe } from "./DevFpsCounter";
import { Plinth } from "./Plinth";
import { SceneController } from "./SceneController";
import { TowerGreybox } from "./buildings/TowerGreybox";
import { towerProject } from "@/data/projects/tower";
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
        className={`fixed inset-0 z-0 ${
          interactive ? "pointer-events-auto" : "pointer-events-none"
        }`}
        aria-hidden={!interactive}
      >
        <Canvas
          frameloop="demand"
          shadows="percentage"
          dpr={effectiveDpr}
          camera={{ position: [0.05, 13.8, 2.35], fov: 38, near: 0.1, far: 120 }}
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: "high-performance",
            preserveDrawingBuffer: false,
          }}
          onCreated={({ gl }) => {
            const dom = gl.domElement;
            const onLost = (e: Event) => {
              e.preventDefault();
              setContextLost(true);
            };
            const onRestored = () => {
              setContextLost(false);
            };
            dom.addEventListener("webglcontextlost", onLost, false);
            dom.addEventListener("webglcontextrestored", onRestored, false);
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
              color={towerProject.lighting.plinthColor}
              edgeColor={towerProject.lighting.edgeColor}
            />
            <TowerGreybox />
            {process.env.NODE_ENV === "development" && <PerfProbe />}
          </PerformanceMonitor>
        </Canvas>
      </div>

      <DevFpsCounter />
    </>
  );
}
