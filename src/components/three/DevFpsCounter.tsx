"use client";

import { useEffect, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useSceneStore } from "@/store/useSceneStore";

/** Mutable telemetry bridge updated inside R3F useFrame without triggering React re-renders. */
const perfTelemetry = {
  lastFrameTs: 0,
  emaFrameMs: 16.7,
  calls: 0,
  triangles: 0,
  frameCount: 0,
};

/**
 * Headless probe mounted inside <Canvas> (dev only).
 * Records frame interval and WebGL render counters on every demand render.
 */
export function PerfProbe() {
  const { gl, invalidate } = useThree();

  useFrame(() => {
    const now = performance.now();
    if (perfTelemetry.lastFrameTs > 0) {
      const dt = now - perfTelemetry.lastFrameTs;
      // Ignore long idle gaps (>250ms) so demand pauses don't skew active FPS
      if (dt > 0 && dt < 250) {
        perfTelemetry.emaFrameMs = perfTelemetry.emaFrameMs * 0.8 + dt * 0.2;
      }
    }
    perfTelemetry.lastFrameTs = now;
    perfTelemetry.calls = gl.info.render.calls;
    perfTelemetry.triangles = gl.info.render.triangles;
    perfTelemetry.frameCount += 1;

    // On the very first frame, useFrame runs before WebGLRenderer populates info counters;
    // request one follow-up frame so the dev badge reports real calls/tris immediately.
    if (perfTelemetry.frameCount === 1) {
      invalidate();
    }
  });

  return null;
}

/**
 * Dev-mode FPS + demand-loop readout.
 * Distinguishes active FPS from IDLE (frameloop="demand" paused).
 */
export function DevFpsCounter() {
  const deviceTier = useSceneStore((s) => s.deviceTier);
  const effectiveDpr = useSceneStore((s) => s.effectiveDpr);
  const perfStatus = useSceneStore((s) => s.perfStatus);
  const routeMode = useSceneStore((s) => s.routeMode);
  const sheetMode = useSceneStore((s) => s.sheetMode);
  const [readout, setReadout] = useState({
    fps: 0,
    idle: true,
    calls: 0,
    triangles: 0,
  });

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;

    const timer = window.setInterval(() => {
      const sinceLast = performance.now() - perfTelemetry.lastFrameTs;
      const idle = perfTelemetry.frameCount === 0 || sinceLast > 350;
      const fps = perfTelemetry.emaFrameMs > 0 ? Math.round(1000 / perfTelemetry.emaFrameMs) : 0;

      setReadout({
        fps: Math.min(fps, 144),
        idle,
        calls: perfTelemetry.calls,
        triangles: perfTelemetry.triangles,
      });
    }, 350);

    return () => window.clearInterval(timer);
  }, []);

  if (process.env.NODE_ENV !== "development") return null;

  // Slide left of the open desktop unit drawer so it never hides Close or floor title
  const drawerShift =
    routeMode === "project-detail" && sheetMode !== "closed"
      ? "md:right-[404px] lg:right-[434px]"
      : "";

  return (
    <aside
      aria-label="Development performance monitor"
      className={`pointer-events-none fixed top-[74px] right-3 z-50 border border-ink bg-white/95 px-2.5 py-1 text-[14px] leading-tight text-ink tabular-nums transition-[right] duration-200 ${drawerShift}`}
    >
      <div className="flex items-center gap-1.5 font-medium">
        <span>{readout.idle ? "IDLE" : `${readout.fps} FPS`}</span>
        <span aria-hidden="true">·</span>
        <span>{deviceTier.toUpperCase()}</span>
        <span aria-hidden="true">·</span>
        <span>{effectiveDpr.toFixed(2)}x</span>
      </div>
      <div className="text-[14px] text-ink-strong">
        {readout.calls}c · {readout.triangles}t · {perfStatus}
      </div>
    </aside>
  );
}
