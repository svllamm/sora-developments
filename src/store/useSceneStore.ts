import { create } from "zustand";
import { getDefaultProject } from "@/data";
import type { DeviceTier } from "@/lib/deviceTier";

export type RouteMode = "home" | "projects" | "project-detail" | "about" | "contact";
export type PerfStatus = "nominal" | "inclined" | "declined" | "fallback";
export type SheetMode = "closed" | "peek" | "expanded";

interface SceneState {
  routeMode: RouteMode;
  activeProjectSlug: string;
  activeChapter: 0 | 1 | 2 | 3 | 4;

  // Interactive Project Details state (Phase 1B)
  selectedFloorIndex: number | null;
  hoveredFloorIndex: number | null;
  selectedUnitId: string | null;
  hoveredUnitId: string | null;
  sheetMode: SheetMode;
  cameraResetNonce: number;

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

  // Contact floorplan completion state (Phase 1C)
  contactPlanCompleted: boolean;

  // Interactive drawer/sheet lock hook
  overlayOpen: boolean;

  setRouteMode: (mode: RouteMode) => void;
  setActiveProjectSlug: (slug: string) => void;
  setActiveChapter: (chapter: 0 | 1 | 2 | 3 | 4) => void;
  setContactPlanCompleted: (completed: boolean) => void;
  selectFloor: (floorIndex: number | null) => void;
  setHoveredFloor: (floorIndex: number | null) => void;
  selectUnit: (unitId: string | null, openSheet?: boolean) => void;
  setHoveredUnit: (unitId: string | null) => void;
  setSheetMode: (mode: SheetMode) => void;
  resetBuildingView: () => void;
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

  selectedFloorIndex: null,
  hoveredFloorIndex: null,
  selectedUnitId: null,
  hoveredUnitId: null,
  sheetMode: "closed",
  cameraResetNonce: 0,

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

  contactPlanCompleted: false,

  overlayOpen: false,

  setRouteMode: (routeMode) =>
    set(() =>
      routeMode !== "project-detail"
        ? {
            routeMode,
            selectedFloorIndex: null,
            hoveredFloorIndex: null,
            selectedUnitId: null,
            hoveredUnitId: null,
            sheetMode: "closed" as SheetMode,
            overlayOpen: false,
          }
        : { routeMode }
    ),
  setActiveProjectSlug: (activeProjectSlug) => set({ activeProjectSlug }),
  setActiveChapter: (chapter) =>
    set((state) => (state.activeChapter === chapter ? state : { activeChapter: chapter })),
  setContactPlanCompleted: (contactPlanCompleted) => set({ contactPlanCompleted }),

  selectFloor: (floorIndex) =>
    set({
      selectedFloorIndex: floorIndex,
      selectedUnitId: null,
      hoveredUnitId: null,
      sheetMode: floorIndex === null ? "closed" : "peek",
      overlayOpen: floorIndex !== null,
    }),
  setHoveredFloor: (hoveredFloorIndex) =>
    set((state) =>
      state.hoveredFloorIndex === hoveredFloorIndex ? state : { hoveredFloorIndex }
    ),
  selectUnit: (selectedUnitId, openSheet = true) =>
    set((state) => ({
      selectedUnitId,
      ...(openSheet && selectedUnitId !== null && state.sheetMode === "closed"
        ? { sheetMode: "peek" as SheetMode, overlayOpen: true }
        : {}),
    })),
  setHoveredUnit: (hoveredUnitId) =>
    set((state) => (state.hoveredUnitId === hoveredUnitId ? state : { hoveredUnitId })),
  setSheetMode: (sheetMode) =>
    set({
      sheetMode,
      overlayOpen: sheetMode !== "closed",
    }),
  resetBuildingView: () =>
    set((state) => ({
      selectedFloorIndex: null,
      hoveredFloorIndex: null,
      selectedUnitId: null,
      hoveredUnitId: null,
      sheetMode: "closed",
      overlayOpen: false,
      cameraResetNonce: state.cameraResetNonce + 1,
    })),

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
