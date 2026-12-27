"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Floor, Unit } from "@/data/types";
import { useSceneStore } from "@/store/useSceneStore";
import { StatusBadge, StatusSwatch } from "./StatusBadge";
import { UnitPlanSvg } from "./UnitPlanSvg";

interface UnitDrawerProps {
  floors: Floor[];
  golden?: boolean;
}

function formatPrice(priceEgp: number): string {
  if (priceEgp <= 0) return "Common Area";
  return `EGP ${priceEgp.toLocaleString("en-US")}`;
}

function StatusLegend() {
  return (
    <div
      aria-label="Unit status legend"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-hairline-strong bg-[#F5EBE1] px-4 py-2.5 text-[14px] font-medium text-ink md:px-5"
    >
      <span className="inline-flex items-center gap-1.5">
        <StatusSwatch status="Available" />
        <span>Available</span>
      </span>
      <span className="inline-flex items-center gap-1.5">
        <StatusSwatch status="Reserved" />
        <span>Reserved</span>
      </span>
      <span className="inline-flex items-center gap-1.5">
        <StatusSwatch status="Sold" />
        <span>Sold</span>
      </span>
    </div>
  );
}

/**
 * Responsive floor & unit explorer:
 * - Desktop (md+): fixed right-side drawer with internal scroll.
 * - Mobile (<md): two-state bottom sheet (Peek ~42dvh / Expanded ~82dvh)
 *   keeping the sliced 3D building clearly visible in the upper viewport during Peek.
 * Supports mutual hover & selection with the 3D unit volumes.
 */
export function UnitDrawer({ floors, golden = false }: UnitDrawerProps) {
  const selectedFloorIndex = useSceneStore((s) => s.selectedFloorIndex);
  const selectedUnitId = useSceneStore((s) => s.selectedUnitId);
  const hoveredUnitId = useSceneStore((s) => s.hoveredUnitId);
  const sheetMode = useSceneStore((s) => s.sheetMode);
  const reducedMotion = useSceneStore((s) => s.reducedMotion);

  const selectUnit = useSceneStore((s) => s.selectUnit);
  const setHoveredUnit = useSceneStore((s) => s.setHoveredUnit);
  const setSheetMode = useSceneStore((s) => s.setSheetMode);
  const resetBuildingView = useSceneStore((s) => s.resetBuildingView);

  const unitRowRefs = useRef<Record<string, HTMLElement | null>>({});

  const activeFloor =
    selectedFloorIndex !== null ? floors[selectedFloorIndex] : null;
  const isOpen = activeFloor !== null && sheetMode !== "closed";

  // Keep panel scrolled smoothly to whichever unit is selected in 3D
  useEffect(() => {
    if (!selectedUnitId || !isOpen) return;
    const el = unitRowRefs.current[selectedUnitId];
    if (el) {
      el.scrollIntoView({
        block: "nearest",
        behavior: reducedMotion ? "auto" : "smooth",
      });
    }
  }, [selectedUnitId, isOpen, reducedMotion]);

  const handleToggleSheet = () => {
    setSheetMode(sheetMode === "expanded" ? "peek" : "expanded");
  };

  const renderUnits = (units: Unit[]) => (
    <div className="divide-y divide-hairline-strong">
      {units.map((unit) => {
        const isSelected = selectedUnitId === unit.id;
        const isHovered = hoveredUnitId === unit.id;
        const highlighted = isSelected || isHovered;

        return (
          <article
            key={unit.id}
            ref={(el) => {
              unitRowRefs.current[unit.id] = el;
            }}
            onPointerEnter={() => setHoveredUnit(unit.id)}
            onPointerLeave={() => {
              if (hoveredUnitId === unit.id) setHoveredUnit(null);
            }}
            onClick={() => selectUnit(unit.id, true)}
            className={`cursor-pointer p-4 transition-colors md:p-5 ${
              highlighted
                ? golden
                  ? "bg-[#F5EBE1] ring-2 ring-inset ring-[#32212F] border-l-4 border-l-[#F0A875]"
                  : "bg-white ring-2 ring-inset ring-ink"
                : "bg-paper hover:bg-[#F5EBE1]/80"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-[14px] font-semibold text-ink tabular-nums">
                  Unit {unit.code}
                </div>
                <h3 className="text-[16px] font-semibold text-ink">
                  {unit.type}
                </h3>
              </div>
              <StatusBadge status={unit.status} />
            </div>

            <dl className="mt-3 grid grid-cols-3 gap-3 border-t border-hairline pt-3 text-[14px] text-ink tabular-nums">
              <div>
                <dt className="text-ink-strong">Area</dt>
                <dd className="font-semibold">{unit.areaSqm} m²</dd>
              </div>
              <div>
                <dt className="text-ink-strong">Beds</dt>
                <dd className="font-semibold">
                  {unit.bedrooms === 0 ? "Commercial" : `${unit.bedrooms} BR`}
                </dd>
              </div>
              <div>
                <dt className="text-ink-strong">Exposure</dt>
                <dd className="font-semibold">{unit.exposure}</dd>
              </div>
            </dl>

            <div className="mt-3 flex items-center justify-between border-t border-hairline pt-3">
              <span className="text-[14px] font-medium text-ink">Price</span>
              <span className="text-[16px] font-semibold text-ink tabular-nums">
                {formatPrice(unit.priceEgp)}
              </span>
            </div>

            {/* Expand mini-floorplan diagram when selected (or on desktop expanded review) */}
            {(isSelected || units.length === 1) && (
              <div className="mt-4">
                <UnitPlanSvg rooms={unit.planRooms} unitCode={unit.code} />
              </div>
            )}
          </article>
        );
      })}
    </div>
  );

  return (
    <AnimatePresence>
      {isOpen && activeFloor && (
        <>
          {/* DESKTOP RIGHT-SIDE DRAWER */}
          <motion.aside
            key="desktop-unit-drawer"
            aria-label={`${activeFloor.levelLabel} residences`}
            initial={{ x: reducedMotion ? 0 : "100%", opacity: reducedMotion ? 1 : 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: reducedMotion ? 0 : "100%", opacity: reducedMotion ? 1 : 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
            data-lenis-prevent
            className="pointer-events-auto fixed top-16 right-0 bottom-0 z-30 hidden w-[390px] flex-col border-l border-ink bg-paper md:flex lg:w-[420px]"
          >
            <div className="flex items-start justify-between gap-4 border-b border-ink p-5">
              <div>
                <p className="text-[14px] font-medium tracking-[0.12em] text-ink uppercase tabular-nums">
                  {activeFloor.levelLabel} · {activeFloor.units.length}{" "}
                  {activeFloor.units.length === 1 ? "Unit" : "Units"}
                </p>
                <h2 className="font-display mt-1 text-[34px] leading-none text-ink">
                  {activeFloor.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={resetBuildingView}
                className="min-h-[40px] cursor-pointer border border-ink bg-[#F5EBE1] px-3 text-[14px] font-medium text-ink transition-colors hover:bg-ink hover:text-[#EBDDD0]"
              >
                Close
              </button>
            </div>

            <StatusLegend />

            <div className="flex-1 overflow-y-auto overscroll-contain">
              {renderUnits(activeFloor.units)}
            </div>

            <div className="border-t border-ink bg-[#F5EBE1] px-5 py-3 text-[14px] text-ink">
              Select a unit to highlight its location and inspect its floorplan.
            </div>
          </motion.aside>

          {/* MOBILE TWO-STATE BOTTOM SHEET (Peek ~42dvh / Expanded ~82dvh) */}
          <motion.aside
            key="mobile-unit-sheet"
            aria-label={`${activeFloor.levelLabel} residences`}
            initial={{ y: reducedMotion ? 0 : "100%" }}
            animate={{
              y: 0,
              height: sheetMode === "expanded" ? "82dvh" : "42dvh",
            }}
            exit={{ y: reducedMotion ? 0 : "100%" }}
            transition={{ duration: reducedMotion ? 0 : 0.28, ease: [0.32, 0.72, 0, 1] }}
            drag={reducedMotion ? false : "y"}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={0.18}
            onDragEnd={(_, info) => {
              if (info.offset.y < -45 || info.velocity.y < -350) {
                setSheetMode("expanded");
              } else if (info.offset.y > 65 || info.velocity.y > 400) {
                if (sheetMode === "expanded") setSheetMode("peek");
                else resetBuildingView();
              }
            }}
            data-lenis-prevent
            className="pointer-events-auto safe-pb fixed inset-x-0 bottom-0 z-30 flex flex-col border-t border-ink bg-paper md:hidden"
          >
            {/* Drag handle + header controls */}
            <div className="shrink-0 border-b border-ink bg-paper px-4 pt-2 pb-3">
              <div
                aria-hidden="true"
                className="mx-auto mb-2.5 h-1 w-10 bg-ink/35"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold text-ink tabular-nums">
                    {activeFloor.levelLabel} · {activeFloor.units.length}{" "}
                    {activeFloor.units.length === 1 ? "Unit" : "Units"}
                  </div>
                  <div className="truncate text-[14px] text-ink-strong">
                    {activeFloor.name}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleSheet}
                    className="min-h-[40px] cursor-pointer border border-ink bg-[#F5EBE1] px-3 text-[14px] font-medium text-ink"
                  >
                    {sheetMode === "expanded" ? "Peek" : "Expand"}
                  </button>
                  <button
                    type="button"
                    onClick={resetBuildingView}
                    aria-label="Close floor sheet"
                    className="min-h-[40px] cursor-pointer border border-ink bg-ink px-3 text-[14px] font-medium text-[#EBDDD0]"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>

            <StatusLegend />

            <div className="flex-1 overflow-y-auto overscroll-contain">
              {renderUnits(activeFloor.units)}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
