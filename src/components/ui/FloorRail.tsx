"use client";

import type { Floor } from "@/data/types";
import { useSceneStore } from "@/store/useSceneStore";

interface FloorRailProps {
  floors: Floor[];
}

/**
 * Compact dark translucent floor selector rail on the left edge of Project Details.
 * Touch targets are >= 38–44px for thumb ergonomics on mid-range mobile.
 */
export function FloorRail({ floors }: FloorRailProps) {
  const selectedFloorIndex = useSceneStore((s) => s.selectedFloorIndex);
  const hoveredFloorIndex = useSceneStore((s) => s.hoveredFloorIndex);
  const selectFloor = useSceneStore((s) => s.selectFloor);
  const setHoveredFloor = useSceneStore((s) => s.setHoveredFloor);
  const resetBuildingView = useSceneStore((s) => s.resetBuildingView);

  const ordered = [...floors].reverse();

  return (
    <nav
      aria-label="Floor levels"
      data-lenis-prevent
      className="pointer-events-auto fixed top-24 left-3 z-30 flex max-h-[calc(100dvh-10rem)] flex-col overflow-y-auto overscroll-contain border border-[#EBDDD0]/22 bg-[#1C121B]/78 backdrop-blur-md md:top-24 md:left-5"
    >
      <button
        type="button"
        onClick={resetBuildingView}
        aria-pressed={selectedFloorIndex === null}
        className={`flex min-h-[44px] min-w-[52px] cursor-pointer items-center justify-center border-b border-[#EBDDD0]/20 px-2 text-[14px] tracking-[0.06em] uppercase transition-colors ${
          selectedFloorIndex === null
            ? "bg-[#F0A875] font-medium text-[#1C121B]"
            : "bg-transparent text-[#EBDDD0] hover:bg-[#EBDDD0]/12"
        }`}
      >
        All
      </button>

      {ordered.map((floor) => {
        const active = selectedFloorIndex === floor.index;
        const hovered = hoveredFloorIndex === floor.index;
        return (
          <button
            key={floor.levelLabel}
            type="button"
            onClick={() => selectFloor(active ? null : floor.index)}
            onPointerEnter={() => setHoveredFloor(floor.index)}
            onPointerLeave={() => {
              if (hoveredFloorIndex === floor.index) setHoveredFloor(null);
            }}
            aria-pressed={active}
            aria-label={`${floor.levelLabel} — ${floor.name}`}
            className={`flex min-h-[38px] min-w-[52px] cursor-pointer items-center justify-center border-b border-[#EBDDD0]/12 px-2 text-[14px] font-normal tabular-nums transition-colors last:border-b-0 ${
              active
                ? "bg-[#F0A875] font-medium text-[#1C121B]"
                : hovered
                ? "bg-[#EBDDD0]/18 text-[#EBDDD0]"
                : "bg-transparent text-[#EBDDD0]/88 hover:bg-[#EBDDD0]/12"
            }`}
          >
            {floor.levelLabel}
          </button>
        );
      })}
    </nav>
  );
}
