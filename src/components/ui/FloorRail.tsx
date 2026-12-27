"use client";

import type { Floor } from "@/data/types";
import { useSceneStore } from "@/store/useSceneStore";

interface FloorRailProps {
  floors: Floor[];
}

/**
 * Compact vertical floor selector on the left edge of Project Details.
 * Touch targets are >= 40–44px for thumb ergonomics on mid-range mobile.
 */
export function FloorRail({ floors }: FloorRailProps) {
  const selectedFloorIndex = useSceneStore((s) => s.selectedFloorIndex);
  const hoveredFloorIndex = useSceneStore((s) => s.hoveredFloorIndex);
  const selectFloor = useSceneStore((s) => s.selectFloor);
  const setHoveredFloor = useSceneStore((s) => s.setHoveredFloor);
  const resetBuildingView = useSceneStore((s) => s.resetBuildingView);

  // Display top-down like a real building section (L14 at top, L1 at bottom)
  const ordered = [...floors].reverse();

  return (
    <nav
      aria-label="Floor levels"
      data-lenis-prevent
      className="pointer-events-auto fixed top-20 left-3 z-30 flex max-h-[calc(100dvh-10rem)] flex-col overflow-y-auto overscroll-contain border border-ink bg-paper/92 backdrop-blur-sm md:top-24 md:left-5"
    >
      <button
        type="button"
        onClick={resetBuildingView}
        aria-pressed={selectedFloorIndex === null}
        className={`flex min-h-[44px] min-w-[52px] cursor-pointer items-center justify-center border-b border-ink px-2 text-[14px] font-semibold transition-colors ${
          selectedFloorIndex === null
            ? "bg-ink text-white"
            : "bg-paper text-ink hover:bg-white"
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
            className={`flex min-h-[38px] min-w-[52px] cursor-pointer items-center justify-center border-b border-hairline px-2 text-[14px] font-medium tabular-nums transition-colors last:border-b-0 ${
              active
                ? "bg-ink text-white"
                : hovered
                ? "bg-white text-ink"
                : "bg-transparent text-ink hover:bg-white"
            }`}
          >
            {floor.levelLabel}
          </button>
        );
      })}
    </nav>
  );
}
