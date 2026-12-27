import { create } from "zustand";
import { getDefaultProject } from "@/data";
import type { DeviceTier } from "@/lib/deviceTier";

export type RouteMode = "home" | "projects" | "project-detail" | "about" | "contact";
export type PerfStatus = "nominal" | "inclined" | "declined" | "fallback";

interface SceneState {
  routeMode: RouteMode;
  activeProjectSlug: string;
  activeChapter: 0 | 1 | 2 | 3;

  // Device & adaptive quality
  deviceTier: DeviceTier;
  webglSupported: boolean;
  contextLost: boolean;
  isTouchDevice: boolean;
  reducedMotion: boolean;
  effectiveDpr: number;
  maxDpr: number;
  shadowMapSize: number;
  perfStatus: PerfStatus;
  rendererName: string;

  // Interactive drawer/sheet lock hook (used in 1B)
  overlayOpen: boolean;

  setRouteMode: (mode: RouteMode) => void;
  setActiveProjectSlug: (slug: string) => void;
  setActiveChapter: (chapter: 0 | 1 | 2 | 3) => void;
  applyHardwareProfile: (profile: {
    tier: DeviceTier;
    webglSupported: boolean;
    isTouchDevice: boolean;
    initialDpr: number;
    maxDpr: number;
    shadowMapSize: number;
    rendererName: string;
  }) => void;
  setContextLost: (lost: boolean) => void;
  setReducedMotion: (reduced: boolean) => void;
  setEffectiveDpr: (dpr: number) => void;
  setPerfStatus: (status: PerfStatus) => void;
  setOverlayOpen: (open: boolean) => void;
}

export const useSceneStore = create<SceneState>((set) => ({
  routeMode: "home",
  activeProjectSlug: getDefaultProject().slug,
  activeChapter: 0,

  deviceTier: "mid",
  webglSupported: true,
  contextLost: false,
  isTouchDevice: false,
  reducedMotion: false,
  effectiveDpr: 1.25,
  maxDpr: 1.5,
  shadowMapSize: 1024,
  perfStatus: "nominal",
  rendererName: "unknown",

  overlayOpen: false,

  setRouteMode: (routeMode) => set({ routeMode }),
  setActiveProjectSlug: (activeProjectSlug) => set({ activeProjectSlug }),
  setActiveChapter: (chapter) =>
    set((state) => (state.activeChapter === chapter ? state : { activeChapter: chapter })),
  applyHardwareProfile: (profile) =>
    set({
      deviceTier: profile.tier,
      webglSupported: profile.webglSupported,
      isTouchDevice: profile.isTouchDevice,
      effectiveDpr: profile.initialDpr,
      maxDpr: profile.maxDpr,
      shadowMapSize: profile.shadowMapSize,
      rendererName: profile.rendererName,
    }),
  setContextLost: (contextLost) => set({ contextLost }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setEffectiveDpr: (effectiveDpr) => set({ effectiveDpr }),
  setPerfStatus: (perfStatus) => set({ perfStatus }),
  setOverlayOpen: (overlayOpen) => set({ overlayOpen }),
}));
