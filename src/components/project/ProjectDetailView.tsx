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
 * Empty space lets pointer drags orbit the building unobstructed.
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
  const isSoraGolden = project.slug === "sora-one";

  return (
    <main
      className={`pointer-events-none fixed inset-0 z-20 ${
        isSoraGolden ? "theme-sora-golden" : ""
      }`}
    >
      {/* Side floor selector rail */}
      <FloorRail floors={project.floors} golden={isSoraGolden} />

      {/* Bottom-left architectural metadata & reset control */}
      <div
        className={`safe-px pointer-events-none fixed inset-x-0 bottom-5 z-20 transition-opacity duration-200 md:right-auto md:bottom-8 md:left-24 ${
          hideBottomCaption ? "opacity-0 md:opacity-100" : "opacity-100"
        }`}
      >
        <div
          className={`pointer-events-auto ml-16 max-w-sm border border-ink p-4 backdrop-blur-sm md:ml-0 md:p-5 ${
            isSoraGolden ? "bg-[#EBDDD0]/94 text-[#32212F]" : "bg-paper/92"
          }`}
        >
          <p className="text-[14px] font-medium tracking-[0.12em] text-ink uppercase tabular-nums">
            {project.code} · {project.location}
          </p>
          <h1 className="font-display mt-1 text-[38px] leading-none text-ink md:text-[46px]">
            {project.name}
          </h1>
          <p className="mt-2 text-[14px] text-ink-strong tabular-nums">
            {project.floors.length} Floors · {project.heightMeters} m · {project.totalAreaSqm}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-hairline pt-3">
            {selectedFloorIndex !== null ? (
              <button
                type="button"
                onClick={resetBuildingView}
                className={`min-h-[40px] cursor-pointer px-4 text-[14px] font-semibold transition-colors ${
                  isSoraGolden
                    ? "sora-cta-apricot"
                    : "border border-ink bg-ink text-white hover:bg-white hover:text-ink"
                }`}
              >
                Full building
              </button>
            ) : (
              <span className="text-[14px] font-medium text-ink">
                Drag to orbit · Tap any floor
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Responsive unit drawer (desktop) / two-state bottom sheet (mobile) */}
      <UnitDrawer floors={project.floors} golden={isSoraGolden} />
    </main>
  );
}
