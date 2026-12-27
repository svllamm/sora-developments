"use client";

import { useEffect } from "react";
import type { Project } from "@/data/types";
import { useSceneStore } from "@/store/useSceneStore";
import { FloorRail } from "@/components/ui/FloorRail";
import { UnitDrawer } from "@/components/ui/UnitDrawer";

interface ProjectDetailViewProps {
  project: Project;
}

/**
 * Full-viewport interactive 3D project stage.
 * Dark dusk edge controls contrast cleanly against the cream UnitDrawer sheet.
 */
export function ProjectDetailView({ project }: ProjectDetailViewProps) {
  const selectedFloorIndex = useSceneStore((s) => s.selectedFloorIndex);
  const sheetMode = useSceneStore((s) => s.sheetMode);
  const setRouteMode = useSceneStore((s) => s.setRouteMode);
  const setActiveProjectSlug = useSceneStore((s) => s.setActiveProjectSlug);
  const resetBuildingView = useSceneStore((s) => s.resetBuildingView);

  useEffect(() => {
    setActiveProjectSlug(project.slug);
    setRouteMode("project-detail");
  }, [project.slug, setActiveProjectSlug, setRouteMode]);

  const hideBottomCaption = sheetMode !== "closed";

  return (
    <main className="pointer-events-none fixed inset-0 z-20">
      {/* Side floor selector rail */}
      <FloorRail floors={project.floors} />

      {/* Full-viewport seamless feathered vignette behind bottom-left caption — ZERO hard box edge */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 -z-10 transition-opacity duration-200 ${
          hideBottomCaption ? "opacity-0 md:opacity-100" : "opacity-100"
        }`}
        style={{
          background:
            "radial-gradient(ellipse 46% 36% at 8% 96%, rgba(28, 18, 27, 0.88) 0%, rgba(28, 18, 27, 0.42) 55%, transparent 100%)",
        }}
      />

      {/* Borderless bottom-left dusk caption & reset control */}
      <div
        className={`safe-px pointer-events-none fixed inset-x-0 bottom-5 z-20 transition-opacity duration-200 md:right-auto md:bottom-8 md:left-24 ${
          hideBottomCaption ? "opacity-0 md:opacity-100" : "opacity-100"
        }`}
      >
        <div className="pointer-events-auto ml-16 max-w-sm text-[#EBDDD0] md:ml-0">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="h-px w-6 bg-[#F0A875]" />
            <p className="text-[14px] font-normal tracking-[0.14em] text-[#EBDDD0]/85 uppercase tabular-nums">
              {project.code} · {project.location}
            </p>
          </div>
          <h1 className="font-display mt-1.5 text-[36px] leading-none font-extralight text-[#EBDDD0] md:text-[48px]">
            {project.name}
          </h1>
          <p className="mt-2 text-[14px] text-[#EBDDD0]/82 tabular-nums md:text-[16px]">
            {project.floors.length} Floors · {project.heightMeters} m · {project.totalAreaSqm}
          </p>

          <div className="mt-3.5 flex flex-wrap items-center gap-3">
            {selectedFloorIndex !== null ? (
              <button
                type="button"
                onClick={resetBuildingView}
                className="min-h-[42px] cursor-pointer bg-[#EBDDD0] px-5 text-[14px] font-medium tracking-[0.12em] text-[#1C121B] uppercase transition-colors hover:bg-[#F0A875]"
              >
                Full building
              </button>
            ) : (
              <span className="text-[14px] font-normal text-[#EBDDD0]/80">
                Drag to orbit · Tap any floor
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Responsive cream unit drawer (alternating contrast against dark 3D stage) */}
      <UnitDrawer floors={project.floors} golden />
    </main>
  );
}
