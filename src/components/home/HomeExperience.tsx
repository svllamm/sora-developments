"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { towerProject } from "@/data/projects/tower";
import { setHomeScrollProgress } from "@/lib/scrollRef";
import { useSceneStore } from "@/store/useSceneStore";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export function HomeExperience() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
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

      const trigger = ScrollTrigger.create({
        id: "home-floorplan-to-tower",
        trigger: container,
        start: "top top",
        end: "bottom bottom",
        scrub: reducedMotion ? false : true,
        onUpdate: (self) => {
          setHomeScrollProgress(self.progress, reducedMotion);
          if (progressBarRef.current) {
            progressBarRef.current.style.transform = `scaleX(${self.progress.toFixed(4)})`;
          }
        },
        onRefresh: (self) => {
          setHomeScrollProgress(self.progress, true);
          if (progressBarRef.current) {
            progressBarRef.current.style.transform = `scaleX(${self.progress.toFixed(4)})`;
          }
        },
      });

      return () => {
        trigger.kill();
      };
    },
    { scope: containerRef, dependencies: [reducedMotion], revertOnUpdate: true }
  );

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
  };

  const scrollToNext = () => {
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    window.scrollTo({
      top: Math.round(maxScroll * 0.42),
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  return (
    <main ref={containerRef} className="relative w-full">
      {/* Top scroll progress hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-16 z-40 h-[2px] bg-hairline"
      >
        <div
          ref={progressBarRef}
          className="h-full origin-left bg-ink"
          style={{ transform: "scaleX(0)" }}
        />
      </div>

      {/* Subtle desktop vertical chapter indicator */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed right-6 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-3 lg:flex"
      >
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-8 w-[2px] transition-colors duration-200"
            style={{
              backgroundColor:
                activeChapter === idx ? "#0A0A0A" : "rgba(10, 10, 10, 0.18)",
            }}
          />
        ))}
      </div>

      {/* CHAPTER 01 — PLAN (0.00 → 0.25) */}
      <section
        aria-label="Chapter 01 — Floorplan"
        className="safe-px relative flex min-h-dvh flex-col justify-between pt-24 pb-10 md:pt-28 md:pb-14"
      >
        <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-between">
          <div className="max-w-3xl bg-paper/75 py-2 pr-4 backdrop-blur-[2px] md:bg-transparent md:py-0 md:backdrop-blur-none">
            <p className="mb-3 text-[14px] font-medium tracking-[0.14em] text-ink uppercase tabular-nums">
              01 / Plan — {towerProject.name}
            </p>
            <h1 className="font-display text-[clamp(3.25rem,9vw,7.75rem)] leading-[0.94] text-ink">
              From a single
              <br />
              drawn plane.
            </h1>
          </div>

          <div className="flex flex-col items-start justify-between gap-6 border-t border-hairline-strong bg-paper/80 pt-5 backdrop-blur-[2px] md:flex-row md:items-end md:bg-transparent md:backdrop-blur-none">
            <div className="flex flex-wrap gap-x-8 gap-y-3 text-[14px] text-ink tabular-nums">
              <div>
                <div className="text-ink-strong">Location</div>
                <div className="font-semibold">{towerProject.location}</div>
              </div>
              <div>
                <div className="text-ink-strong">Levels</div>
                <div className="font-semibold">{towerProject.floors.length} Floors</div>
              </div>
              <div>
                <div className="text-ink-strong">Height</div>
                <div className="font-semibold">{towerProject.heightMeters} m</div>
              </div>
              <div>
                <div className="text-ink-strong">Gross Area</div>
                <div className="font-semibold">{towerProject.totalAreaSqm}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={scrollToNext}
              className="cursor-pointer border border-ink bg-ink px-5 py-3 text-[14px] font-medium text-white transition-colors hover:bg-white hover:text-ink"
            >
              Scroll to extrude
            </button>
          </div>
        </div>
      </section>

      {/* CHAPTER 02 — EXTRUSION (0.25 → 0.60) */}
      <section
        aria-label="Chapter 02 — Extrusion"
        className="safe-px relative flex min-h-[115dvh] items-center py-20"
      >
        <div className="mx-auto w-full max-w-[1440px]">
          <div className="max-w-md border-l-2 border-ink bg-paper/88 p-6 backdrop-blur-sm md:p-8">
            <p className="mb-3 text-[14px] font-medium tracking-[0.14em] text-ink uppercase tabular-nums">
              02 / Extrusion
            </p>
            <h2 className="font-display text-[clamp(2.5rem,5.2vw,4.5rem)] leading-[0.98] text-ink">
              Form rises
              <br />
              level by level.
            </h2>
            <p className="mt-5 text-[15px] leading-relaxed text-ink-strong">
              Fourteen calibrated floor plates lift from a limestone podium around a rigid
              central core. Two subtle upper setbacks lighten the silhouette while opening
              private terraces to the horizon.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-hairline pt-4 text-[14px] text-ink tabular-nums">
              <div>
                <div className="font-semibold">4 Units / Plate</div>
                <div>Typical residential</div>
              </div>
              <div>
                <div className="font-semibold">2 Setbacks</div>
                <div>Levels 07 &amp; 11</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CHAPTER 03 — MASSING & CONTEXT (0.60 → 0.85) */}
      <section
        aria-label="Chapter 03 — Massing and Context"
        className="safe-px relative flex min-h-[115dvh] items-center py-20"
      >
        <div className="mx-auto flex w-full max-w-[1440px] justify-end">
          <div className="max-w-md border-r-2 border-ink bg-paper/88 p-6 text-left backdrop-blur-sm md:p-8">
            <p className="mb-3 text-[14px] font-medium tracking-[0.14em] text-ink uppercase tabular-nums">
              03 / Context
            </p>
            <h2 className="font-display text-[clamp(2.5rem,5.2vw,4.5rem)] leading-[0.98] text-ink">
              Anchored in
              <br />
              urban light.
            </h2>
            <p className="mt-5 text-[15px] leading-relaxed text-ink-strong">
              Surrounding courtyard blocks and low-rise neighbours establish clear human
              proportion. Shifting daylight sweeps across the greybox massing to test shadow
              depth before facade materials are authored.
            </p>
            <div className="mt-6 border-t border-hairline pt-4 text-[14px] font-medium text-ink tabular-nums">
              Phase 1A Greybox · Pure Monochrome Study
            </div>
          </div>
        </div>
      </section>

      {/* CHAPTER 04 — HORIZON & CTA (0.85 → 1.00) */}
      <section
        aria-label="Chapter 04 — Horizon"
        className="safe-px relative flex min-h-dvh flex-col justify-end pb-14 pt-28 md:pb-20"
      >
        <div className="mx-auto w-full max-w-[1440px]">
          <div className="max-w-2xl border border-ink bg-paper/92 p-6 backdrop-blur-sm md:p-10">
            <p className="mb-3 text-[14px] font-medium tracking-[0.14em] text-ink uppercase tabular-nums">
              04 / Horizon — {towerProject.code}
            </p>
            <h2 className="font-display text-[clamp(2.75rem,6vw,5.25rem)] leading-[0.96] text-ink">
              Architecture held
              <br />
              in quiet balance.
            </h2>
            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-ink-strong">
              Next milestone (Phase 1B): rotate the full tower, slice any level from L1 to
              L14, and inspect unit dimensions, status patterns, and floorplan diagrams.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={scrollToTop}
                className="cursor-pointer border border-ink bg-ink px-6 py-3 text-[14px] font-medium text-white transition-colors hover:bg-white hover:text-ink"
              >
                Replay from plan
              </button>
              <span className="border border-ink bg-white px-4 py-3 text-[14px] font-medium text-ink">
                Interactive Tower Explorer — Phase 1B
              </span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
