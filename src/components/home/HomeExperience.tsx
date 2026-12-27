"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { towerProject } from "@/data/projects/tower";
import { setHomeScrollProgress } from "@/lib/scrollRef";
import { scrollToChapter } from "@/lib/scrollToChapter";
import { useSceneStore } from "@/store/useSceneStore";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const CHAPTER_NAV = ["Hero", "Plan", "Extrude", "Context", "Horizon"] as const;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Strict non-overlapping opacity curve per chapter:
 * Hero fades completely to 0 BEFORE 01 Plan begins appearing, and every chapter
 * sits inside one full-viewport sticky stage so feathered scrims NEVER show hard horizontal edges.
 */
function chapterOpacity(
  p: number,
  fadeInStart: number,
  fullStart: number,
  fullEnd: number,
  fadeOutEnd: number
): number {
  if (p < fadeInStart || p > fadeOutEnd) return 0;
  if (p < fullStart) return smoothstep(fadeInStart, fullStart, p);
  if (p > fullEnd) return 1 - smoothstep(fullEnd, fadeOutEnd, p);
  return 1;
}

function applyPanelState(
  el: HTMLElement | null,
  opacity: number,
  driftY: number
): void {
  if (!el) return;
  const clamped = Math.max(0, Math.min(1, opacity));
  el.style.opacity = clamped.toFixed(4);
  el.style.transform = `translate3d(0, ${driftY.toFixed(1)}px, 0)`;
  el.style.pointerEvents = clamped > 0.2 ? "auto" : "none";
  el.style.visibility = clamped > 0.005 ? "visible" : "hidden";
}

function applyScrimOpacity(el: HTMLElement | null, opacity: number): void {
  if (!el) return;
  el.style.opacity = Math.max(0, Math.min(1, opacity)).toFixed(4);
}

export function HomeExperience() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const heroRef = useRef<HTMLDivElement | null>(null);
  const planRef = useRef<HTMLDivElement | null>(null);
  const extrudeRef = useRef<HTMLDivElement | null>(null);
  const contextRef = useRef<HTMLDivElement | null>(null);
  const horizonRef = useRef<HTMLDivElement | null>(null);

  const leftScrimRef = useRef<HTMLDivElement | null>(null);
  const rightScrimRef = useRef<HTMLDivElement | null>(null);
  const mobileScrimRef = useRef<HTMLDivElement | null>(null);

  const reducedMotion = useSceneStore((s) => s.reducedMotion);
  const activeChapter = useSceneStore((s) => s.activeChapter);
  const setRouteMode = useSceneStore((s) => s.setRouteMode);

  useEffect(() => {
    setRouteMode("home");
    setHomeScrollProgress(0, true);
  }, [setRouteMode]);

  useGSAP(
    () => {
      const container = containerRef.current;
      if (!container) return;

      ScrollTrigger.config({ ignoreMobileResize: true });

      const syncOverlays = (p: number) => {
        // Strict non-overlapping windows — dead zones ensure two chapters NEVER bleed together
        // Hero: full 0.00..0.04, completely gone by 0.115
        const opHero = chapterOpacity(p, -0.1, 0.0, 0.04, 0.115);
        // 01 Plan: starts after Hero is fully 0 (0.165), full 0.21..0.30, gone by 0.36
        const opPlan = chapterOpacity(p, 0.165, 0.215, 0.3, 0.365);
        // 02 Extrude: full 0.46..0.54, gone by 0.605
        const opExtrude = chapterOpacity(p, 0.405, 0.46, 0.54, 0.605);
        // 03 Context: full 0.70..0.78, gone by 0.84
        const opContext = chapterOpacity(p, 0.645, 0.7, 0.78, 0.84);
        // 04 Horizon: full 0.92..1.00
        const opHorizon = chapterOpacity(p, 0.875, 0.925, 1.0, 1.1);

        const drift = reducedMotion ? 0 : 18;
        applyPanelState(heroRef.current, opHero, p < 0.04 ? 0 : -drift * (1 - opHero));
        applyPanelState(
          planRef.current,
          opPlan,
          p < 0.215 ? drift * (1 - opPlan) : -drift * (1 - opPlan)
        );
        applyPanelState(
          extrudeRef.current,
          opExtrude,
          p < 0.46 ? drift * (1 - opExtrude) : -drift * (1 - opExtrude)
        );
        applyPanelState(
          contextRef.current,
          opContext,
          p < 0.7 ? drift * (1 - opContext) : -drift * (1 - opContext)
        );
        applyPanelState(horizonRef.current, opHorizon, drift * (1 - opHorizon));

        // Full-viewport fixed scrims fade smoothly with chapter text — ZERO hard horizontal edges
        const leftStrength = Math.max(opHero, opExtrude, opHorizon);
        applyScrimOpacity(leftScrimRef.current, leftStrength);
        applyScrimOpacity(rightScrimRef.current, opContext);
        applyScrimOpacity(mobileScrimRef.current, Math.max(leftStrength, opContext));

        if (progressBarRef.current) {
          progressBarRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
        }
      };

      syncOverlays(0);

      const trigger = ScrollTrigger.create({
        id: "home-dusk-waterfront-to-tower",
        trigger: container,
        start: "top top",
        end: "bottom bottom",
        scrub: reducedMotion ? false : true,
        onUpdate: (self) => {
          setHomeScrollProgress(self.progress, reducedMotion);
          syncOverlays(self.progress);
        },
        onRefresh: (self) => {
          setHomeScrollProgress(self.progress, true);
          syncOverlays(self.progress);
        },
      });

      return () => {
        trigger.kill();
      };
    },
    { scope: containerRef, dependencies: [reducedMotion], revertOnUpdate: true }
  );

  const jump = (idx: number) => scrollToChapter(idx, reducedMotion);

  return (
    <main ref={containerRef} className="relative h-[520dvh] w-full text-[#EBDDD0]">
      {/* Exact invisible scroll anchors aligned to 0%, 25%, 50%, 75%, 100% */}
      <div id="chapter-0" aria-hidden="true" className="pointer-events-none absolute top-0 left-0 h-px w-px" />
      <div id="chapter-1" aria-hidden="true" className="pointer-events-none absolute top-[25%] left-0 h-px w-px" />
      <div id="chapter-2" aria-hidden="true" className="pointer-events-none absolute top-[50%] left-0 h-px w-px" />
      <div id="chapter-3" aria-hidden="true" className="pointer-events-none absolute top-[75%] left-0 h-px w-px" />
      <div id="chapter-4" aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 h-px w-px" />

      {/* Top scroll progress hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-[#EBDDD0]/10"
      >
        <div
          ref={progressBarRef}
          className="h-full origin-left bg-[#F0A875]"
          style={{ transform: "scaleX(0)" }}
        />
      </div>

      {/* Full-viewport persistent feathered plum scrims — fade smoothly, ZERO sharp horizontal edges */}
      <div
        ref={leftScrimRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 hidden bg-gradient-to-r from-[#1C121B]/90 via-[#1C121B]/52 via-[42%] to-transparent md:block"
        style={{ opacity: 1 }}
      />
      <div
        ref={rightScrimRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 hidden bg-gradient-to-l from-[#1C121B]/92 via-[#1C121B]/58 via-[42%] to-transparent md:block"
        style={{ opacity: 0 }}
      />
      <div
        ref={mobileScrimRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-[58dvh] bg-gradient-to-t from-[#1C121B]/96 via-[#1C121B]/78 to-transparent md:hidden"
        style={{ opacity: 1 }}
      />

      {/* Minimal vertical chapter indicator (desktop right edge) */}
      <nav
        aria-label="Home chapters"
        className="fixed right-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-3 lg:flex"
      >
        {CHAPTER_NAV.map((label, idx) => {
          const active = activeChapter === idx;
          return (
            <button
              key={label}
              type="button"
              onClick={() => jump(idx)}
              aria-current={active ? "step" : undefined}
              aria-label={`Jump to 0${idx} ${label}`}
              className="group flex cursor-pointer items-center gap-2.5"
            >
              <span
                className={`text-[14px] tracking-[0.12em] uppercase transition-opacity ${
                  active
                    ? "text-[#F0A875] opacity-100"
                    : "text-[#EBDDD0]/75 opacity-0 group-hover:opacity-100"
                }`}
              >
                {label}
              </span>
              <span
                className="h-7 w-[2px] transition-colors duration-200"
                style={{
                  backgroundColor: active ? "#F0A875" : "rgba(235, 221, 208, 0.24)",
                }}
              />
            </button>
          );
        })}
      </nav>

      {/* Single full-viewport sticky editorial stage — overlays cross-fade cleanly with ZERO overlap */}
      <div className="sticky top-0 z-20 h-dvh w-full overflow-hidden">
        {/* 00 HERO */}
        <section
          ref={heroRef}
          aria-label="Hero — Sora One at Dusk"
          className="safe-px absolute inset-0 flex flex-col justify-between pt-28 pb-7 will-change-transform md:pt-32 md:pb-9"
        >
          <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-end md:justify-center">
            <div className="max-w-[520px] pb-8 md:pb-0">
              <div className="flex items-center gap-3.5">
                <span aria-hidden="true" className="h-px w-8 bg-[#F0A875]" />
                <p className="text-[14px] font-normal tracking-[0.14em] text-[#EBDDD0]/88 uppercase">
                  {towerProject.location}
                </p>
              </div>

              <h1 className="font-display mt-5 text-[clamp(2.45rem,4.4vw,4rem)] leading-[1.03] font-extralight text-[#EBDDD0]">
                Quiet architecture,
                <br />
                lit from within.
              </h1>

              <p className="mt-5 text-[16px] leading-[1.58] font-normal text-[#EBDDD0]/84 md:text-[19px]">
                Fourteen limestone levels along the east promenade. Explore every floor
                plate, sightline, and residence before handover.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/projects/sora-one"
                  className="inline-flex min-h-[48px] items-center justify-center bg-[#EBDDD0] px-7 text-[14px] font-medium tracking-[0.14em] text-[#1C121B] uppercase transition-colors hover:bg-[#F0A875] hover:text-[#1C121B]"
                >
                  Explore Sora One
                </Link>
                <button
                  type="button"
                  onClick={() => jump(1)}
                  className="inline-flex min-h-[48px] cursor-pointer items-center justify-center border border-[#EBDDD0]/45 bg-transparent px-7 text-[14px] font-normal tracking-[0.14em] text-[#EBDDD0] uppercase transition-colors hover:border-[#F0A875] hover:text-[#F0A875]"
                >
                  Start from plan
                </button>
              </div>
            </div>
          </div>

          <div className="mx-auto w-full max-w-[1440px]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#EBDDD0]/20 pt-4 text-[14px] font-normal tracking-[0.12em] text-[#EBDDD0]/82 uppercase tabular-nums">
              <span>{towerProject.floors.length} Calibrated Levels</span>
              <span aria-hidden="true" className="text-[#F0A875]">·</span>
              <span>Waterfront Promenade</span>
              <span aria-hidden="true" className="text-[#F0A875]">·</span>
              <span>Delivery 2027</span>
            </div>
          </div>
        </section>

        {/* 01 PLAN */}
        <section
          ref={planRef}
          aria-label="Chapter 01 — Floorplan"
          className="safe-px absolute inset-0 flex flex-col justify-between pt-28 pb-9 will-change-transform md:pb-12"
          style={{ opacity: 0, visibility: "hidden", pointerEvents: "none" }}
        >
          <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-between">
            <div className="max-w-[520px]">
              <div className="flex items-center gap-3.5">
                <span aria-hidden="true" className="h-px w-8 bg-[#F0A875]" />
                <p className="text-[14px] font-normal tracking-[0.14em] text-[#EBDDD0]/86 uppercase tabular-nums">
                  01 / Plan — {towerProject.name}
                </p>
              </div>
              <h2 className="font-display mt-4 text-[clamp(2.35rem,4.2vw,3.9rem)] leading-[1.03] font-extralight text-[#EBDDD0]">
                From a single
                <br />
                drawn plane.
              </h2>
            </div>

            <div className="flex flex-col items-start justify-between gap-5 border-t border-[#EBDDD0]/20 pt-5 md:flex-row md:items-end">
              <div className="flex flex-wrap gap-x-8 gap-y-3 text-[14px] text-[#EBDDD0] tabular-nums">
                <div>
                  <div className="tracking-[0.1em] text-[#EBDDD0]/70 uppercase">Location</div>
                  <div className="mt-0.5 text-[16px] font-normal">{towerProject.location}</div>
                </div>
                <div>
                  <div className="tracking-[0.1em] text-[#EBDDD0]/70 uppercase">Levels</div>
                  <div className="mt-0.5 text-[16px] font-normal">{towerProject.floors.length} Floors</div>
                </div>
                <div>
                  <div className="tracking-[0.1em] text-[#EBDDD0]/70 uppercase">Height</div>
                  <div className="mt-0.5 text-[16px] font-normal">{towerProject.heightMeters} m</div>
                </div>
                <div>
                  <div className="tracking-[0.1em] text-[#EBDDD0]/70 uppercase">Gross Area</div>
                  <div className="mt-0.5 text-[16px] font-normal">{towerProject.totalAreaSqm}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => jump(2)}
                className="cursor-pointer border border-[#F0A875]/75 bg-transparent px-7 py-3 text-[14px] font-normal tracking-[0.14em] text-[#F0A875] uppercase transition-colors hover:bg-[#F0A875] hover:text-[#1C121B]"
              >
                Extrude tower
              </button>
            </div>
          </div>
        </section>

        {/* 02 EXTRUSION */}
        <section
          ref={extrudeRef}
          aria-label="Chapter 02 — Extrusion"
          className="safe-px absolute inset-0 flex items-end pt-24 pb-12 will-change-transform md:items-center md:py-24"
          style={{ opacity: 0, visibility: "hidden", pointerEvents: "none" }}
        >
          <div className="mx-auto w-full max-w-[1440px]">
            <div className="max-w-[520px]">
              <div className="flex items-center gap-3.5">
                <span aria-hidden="true" className="h-px w-8 bg-[#F0A875]" />
                <p className="text-[14px] font-normal tracking-[0.14em] text-[#EBDDD0]/86 uppercase tabular-nums">
                  02 / Extrusion
                </p>
              </div>
              <h2 className="font-display mt-4 text-[clamp(2.25rem,4.1vw,3.85rem)] leading-[1.04] font-extralight text-[#EBDDD0]">
                Form rises
                <br />
                level by level.
              </h2>
              <p className="mt-5 text-[16px] leading-[1.6] font-normal text-[#EBDDD0]/86 md:text-[19px]">
                Fourteen calibrated floor plates lift from a limestone podium around a rigid
                central core. Two upper setbacks lighten the silhouette and open private
                terraces to the horizon.
              </p>
              <div className="mt-6 flex flex-wrap gap-x-8 gap-y-2 border-t border-[#EBDDD0]/20 pt-4 text-[14px] text-[#EBDDD0] tabular-nums">
                <span>4 Units / Plate · Typical</span>
                <span aria-hidden="true" className="text-[#F0A875]">·</span>
                <span>2 Setbacks · L07 &amp; L11</span>
              </div>
            </div>
          </div>
        </section>

        {/* 03 CONTEXT */}
        <section
          ref={contextRef}
          aria-label="Chapter 03 — Massing and Context"
          className="safe-px absolute inset-0 flex items-end pt-24 pb-12 will-change-transform md:items-center md:py-24"
          style={{ opacity: 0, visibility: "hidden", pointerEvents: "none" }}
        >
          <div className="mx-auto flex w-full max-w-[1440px] justify-start md:justify-end lg:pr-36">
            <div className="max-w-[520px] text-left">
              <div className="flex items-center gap-3.5">
                <span aria-hidden="true" className="h-px w-8 bg-[#F0A875]" />
                <p className="text-[14px] font-normal tracking-[0.14em] text-[#EBDDD0]/86 uppercase tabular-nums">
                  03 / Context
                </p>
              </div>
              <h2 className="font-display mt-4 text-[clamp(2.25rem,4.1vw,3.85rem)] leading-[1.04] font-extralight text-[#EBDDD0]">
                Anchored in
                <br />
                urban light.
              </h2>
              <p className="mt-5 text-[16px] leading-[1.6] font-normal text-[#EBDDD0]/86 md:text-[19px]">
                Surrounding low-rise blocks, a lit distant skyline, and the quiet waterfront
                promenade establish human scale. Evening light spills from every elevation
                across the bay below.
              </p>
              <div className="mt-6 border-t border-[#EBDDD0]/20 pt-4 text-[14px] font-normal tracking-[0.12em] text-[#EBDDD0]/82 uppercase tabular-nums">
                New Cairo · Est. Completion 2027
              </div>
            </div>
          </div>
        </section>

        {/* 04 HORIZON & CTA */}
        <section
          ref={horizonRef}
          aria-label="Chapter 04 — Horizon"
          className="safe-px absolute inset-0 flex flex-col justify-end pt-24 pb-12 will-change-transform md:pb-16"
          style={{ opacity: 0, visibility: "hidden", pointerEvents: "none" }}
        >
          <div className="mx-auto w-full max-w-[1440px]">
            <div className="max-w-[520px]">
              <div className="flex items-center gap-3.5">
                <span aria-hidden="true" className="h-px w-8 bg-[#F0A875]" />
                <p className="text-[14px] font-normal tracking-[0.14em] text-[#EBDDD0]/86 uppercase tabular-nums">
                  04 / Horizon — {towerProject.code}
                </p>
              </div>
              <h2 className="font-display mt-4 text-[clamp(2.35rem,4.2vw,3.95rem)] leading-[1.03] font-extralight text-[#EBDDD0]">
                Architecture held
                <br />
                in quiet balance.
              </h2>
              <p className="mt-5 text-[16px] leading-[1.6] font-normal text-[#EBDDD0]/86 md:text-[19px]">
                Step inside Sora One to rotate the building, explore floor plates from L1 to
                L14, and review residence layouts and live availability.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/projects/sora-one"
                  className="inline-flex min-h-[48px] items-center justify-center bg-[#EBDDD0] px-7 text-[14px] font-medium tracking-[0.14em] text-[#1C121B] uppercase transition-colors hover:bg-[#F0A875] hover:text-[#1C121B]"
                >
                  Explore residences
                </Link>
                <button
                  type="button"
                  onClick={() => jump(0)}
                  className="inline-flex min-h-[48px] cursor-pointer items-center justify-center border border-[#EBDDD0]/45 bg-transparent px-7 text-[14px] font-normal tracking-[0.14em] text-[#EBDDD0] uppercase transition-colors hover:border-[#F0A875] hover:text-[#F0A875]"
                >
                  Replay from hero
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
